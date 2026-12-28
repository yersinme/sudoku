-- Шаг 5: друзья.
-- Выполнить один раз после 0003: Supabase, раздел SQL Editor, вставить весь файл, Run.
-- При успехе внизу появится строка «Друзья подключены».
begin;

-- Когда игрок последний раз был на сайте. Видят это только друзья.
alter table public.profiles add column seen_at timestamptz;

-- Заявка и дружба это одна строка: from_id позвал, to_id согласился или ещё нет.
create table public.friends (
  from_id uuid not null references public.profiles (user_id) on delete cascade,
  to_id uuid not null references public.profiles (user_id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
-- На двоих одна строка, кто бы ни позвал первым.
create unique index friends_pair_idx
  on public.friends (least(from_id, to_id), greatest(from_id, to_id));
create index friends_to_idx on public.friends (to_id);

create table public.invites (
  from_id uuid not null references public.profiles (user_id) on delete cascade,
  to_id uuid not null references public.profiles (user_id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id)
);
create index invites_to_idx on public.invites (to_id);
create index invites_room_idx on public.invites (room_id);

-- Как и раньше: политик нет, работает только наш сервер.
alter table public.friends enable row level security;
alter table public.invites enable row level security;
revoke all on public.friends, public.invites from public, anon, authenticated;
grant select, insert, update, delete on public.friends, public.invites to service_role;

create function public.are_friends(p_one uuid, p_two uuid) returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.friends f
    where f.accepted
      and ((f.from_id = p_one and f.to_id = p_two) or (f.from_id = p_two and f.to_id = p_one))
  );
$$;

-- Отмечает «я в сети» и отдаёт друзей, заявки и приглашения.
create function public.friends_pulse(p_user uuid) returns jsonb
language plpgsql volatile set search_path = ''
as $$
begin
  update public.profiles set seen_at = now() where user_id = p_user;

  return jsonb_build_object(
    'friends', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'publicId', t.public_id, 'nick', t.nick, 'online', t.online, 'busy', t.busy
        )
        order by t.online desc, lower(t.nick), t.public_id
      ), '[]'::jsonb)
      from (
        select
          p.public_id,
          p.nick,
          coalesce(p.seen_at > now() - interval '40 seconds', false) as online,
          exists (
            select 1
            from public.rooms r join public.battles b on b.id = r.battle_id
            where (r.host_id = p.user_id or r.guest_id = p.user_id) and b.finished_at is null
          ) as busy
        from public.friends f
        join public.profiles p
          on p.user_id = case when f.from_id = p_user then f.to_id else f.from_id end
        where f.accepted and (f.from_id = p_user or f.to_id = p_user)
      ) t
    ),
    'incoming', (
      select coalesce(jsonb_agg(
        jsonb_build_object('publicId', p.public_id, 'nick', p.nick) order by f.created_at desc
      ), '[]'::jsonb)
      from public.friends f join public.profiles p on p.user_id = f.from_id
      where f.to_id = p_user and not f.accepted
    ),
    'outgoing', (
      select coalesce(jsonb_agg(
        jsonb_build_object('publicId', p.public_id, 'nick', p.nick) order by f.created_at desc
      ), '[]'::jsonb)
      from public.friends f join public.profiles p on p.user_id = f.to_id
      where f.from_id = p_user and not f.accepted
    ),
    -- Приглашение живёт 5 минут и только пока позвавший ждёт в комнате один.
    'invites', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'room', r.id, 'level', r.level, 'nick', p.nick, 'at', i.created_at
        )
        order by i.created_at desc
      ), '[]'::jsonb)
      from public.invites i
      join public.rooms r on r.id = i.room_id
      join public.profiles p on p.user_id = i.from_id
      where i.to_id = p_user
        and i.created_at > now() - interval '5 minutes'
        and r.host_id = i.from_id
        and r.guest_id is null
    )
  );
end;
$$;

-- Поиск по началу ника или по точному ID.
create function public.search_players(p_user uuid, p_query text) returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('publicId', t.public_id, 'nick', t.nick)
    order by t.rank, lower(t.nick), t.public_id
  ), '[]'::jsonb)
  from (
    select
      p.public_id,
      p.nick,
      case
        when p.public_id = upper(p_query) then 0
        when lower(p.nick) = lower(p_query) then 1
        else 2
      end as rank
    from public.profiles p
    where p.user_id <> p_user
      and (p.public_id = upper(p_query) or starts_with(lower(p.nick), lower(p_query)))
    order by 3, lower(p.nick), p.public_id
    limit 20
  ) t;
$$;

-- Отправляет заявку. Если тот игрок уже позвал сам, сразу принимает её.
create function public.add_friend(p_user uuid, p_public_id text) returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_other uuid;
begin
  select user_id into v_other from public.profiles where public_id = p_public_id;
  if v_other is null or v_other = p_user then
    return 'not_found';
  end if;

  update public.friends set accepted = true
  where from_id = v_other and to_id = p_user;
  if found then
    return 'friend';
  end if;

  if (select count(*) from public.friends where from_id = p_user and not accepted) >= 50 then
    return 'limit';
  end if;
  insert into public.friends (from_id, to_id) values (p_user, v_other) on conflict do nothing;
  if not found then
    -- Строка уже есть: моя старая или встречная, созданная в этот же миг.
    update public.friends set accepted = true where from_id = v_other and to_id = p_user;
  end if;
  return case when public.are_friends(p_user, v_other) then 'friend' else 'sent' end;
end;
$$;

-- Отклонить заявку, отменить свою или убрать из друзей.
create function public.remove_friend(p_user uuid, p_public_id text) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_other uuid;
begin
  select user_id into v_other from public.profiles where public_id = p_public_id;
  delete from public.friends
  where (from_id = p_user and to_id = v_other) or (from_id = v_other and to_id = p_user);
  delete from public.invites
  where (from_id = p_user and to_id = v_other) or (from_id = v_other and to_id = p_user);
end;
$$;

-- Зовёт друга в комнату, где игрок ждёт один.
create function public.invite_friend(p_user uuid, p_public_id text) returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_other uuid;
  v_room uuid;
begin
  select user_id into v_other from public.profiles where public_id = p_public_id;
  if v_other is null or not public.are_friends(p_user, v_other) then
    return 'not_friends';
  end if;
  select id into v_room from public.rooms where host_id = p_user and guest_id is null;
  if v_room is null then
    return 'no_room';
  end if;
  insert into public.invites (from_id, to_id, room_id) values (p_user, v_other, v_room)
  on conflict (from_id, to_id) do update set room_id = excluded.room_id, created_at = now();
  return 'ok';
end;
$$;

-- Входит по приглашению. Код закрытой комнаты не нужен и другу не показывается.
create function public.accept_invite(p_user uuid, p_room uuid) returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_code text;
  v_result text;
begin
  select r.code into v_code
  from public.invites i join public.rooms r on r.id = i.room_id
  where i.to_id = p_user
    and i.room_id = p_room
    and i.created_at > now() - interval '5 minutes'
    and i.from_id in (r.host_id, r.guest_id)
    and public.are_friends(i.from_id, p_user);
  if v_code is null then
    return 'not_found';
  end if;
  -- Прошлые ошибки с кодом приглашённому не мешают.
  delete from public.room_tries where room_id = p_room and user_id = p_user;
  v_result := public.join_room(p_room, p_user, v_code);
  delete from public.invites where to_id = p_user and room_id = p_room;
  return v_result;
end;
$$;

create function public.decline_invite(p_user uuid, p_room uuid) returns void
language sql volatile set search_path = ''
as $$
  delete from public.invites where to_id = p_user and room_id = p_room;
$$;

revoke execute on function
  public.are_friends(uuid, uuid),
  public.friends_pulse(uuid),
  public.search_players(uuid, text),
  public.add_friend(uuid, text),
  public.remove_friend(uuid, text),
  public.invite_friend(uuid, text),
  public.accept_invite(uuid, uuid),
  public.decline_invite(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.are_friends(uuid, uuid),
  public.friends_pulse(uuid),
  public.search_players(uuid, text),
  public.add_friend(uuid, text),
  public.remove_friend(uuid, text),
  public.invite_friend(uuid, text),
  public.accept_invite(uuid, uuid),
  public.decline_invite(uuid, uuid)
to service_role;

commit;

select 'Друзья подключены' as "Готово";
