-- Шаг 3: комнаты.
-- Выполнить один раз после 0001: Supabase, раздел SQL Editor, вставить весь файл, Run.
begin;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 24),
  level text not null check (level in ('easy', 'medium', 'hard', 'expert')),
  is_private boolean not null,
  code text not null,
  host_id uuid not null unique references public.profiles (user_id) on delete cascade,
  guest_id uuid unique references public.profiles (user_id) on delete set null,
  host_seen timestamptz not null default now(),
  guest_seen timestamptz,
  created_at timestamptz not null default now(),
  check (guest_id is distinct from host_id)
);

-- Сколько раз игрок ошибся с кодом комнаты.
create table public.room_tries (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  tries integer not null default 0,
  last_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- Как и в 0001: политик нет, работает только наш сервер.
alter table public.rooms enable row level security;
alter table public.room_tries enable row level security;
revoke all on public.rooms, public.room_tries from public, anon, authenticated;
grant select, insert, update, delete on public.rooms, public.room_tries to service_role;

-- Игрок уходит. Если ушёл хозяин, комната переходит второму игроку, пустая удаляется.
create function public.leave_room(p_user uuid) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  delete from public.rooms where host_id = p_user and guest_id is null;
  update public.rooms
  set host_id = guest_id, host_seen = coalesce(guest_seen, now()), guest_id = null, guest_seen = null
  where host_id = p_user;
  update public.rooms set guest_id = null, guest_seen = null where guest_id = p_user;
end;
$$;

-- Кто не появлялся 5 минут, тот ушёл. Запас нужен, чтобы успеть отправить приглашение.
create function public.clean_rooms() returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_limit timestamptz := now() - interval '5 minutes';
begin
  update public.rooms set guest_id = null, guest_seen = null
  where guest_id is not null and guest_seen < v_limit;
  delete from public.rooms where host_seen < v_limit and guest_id is null;
  update public.rooms
  set host_id = guest_id, host_seen = guest_seen, guest_id = null, guest_seen = null
  where host_seen < v_limit and guest_id is not null;
end;
$$;

-- Список для всех. Кода здесь нет, видно только, что комната закрытая.
create function public.list_rooms(p_user uuid) returns jsonb
language plpgsql volatile set search_path = ''
as $$
begin
  perform public.clean_rooms();
  return (
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
    from (
      select
        r.id,
        r.name,
        r.level,
        r.is_private as "isPrivate",
        h.nick as host,
        case when r.guest_id is null then 1 else 2 end as players,
        (r.host_id = p_user or r.guest_id is not distinct from p_user) as mine
      from public.rooms r
      join public.profiles h on h.user_id = r.host_id
      order by
        (r.host_id = p_user or r.guest_id is not distinct from p_user) desc,
        (r.guest_id is null) desc,
        r.created_at desc
      limit 50
    ) t
  );
end;
$$;

create function public.create_room(p_user uuid, p_name text, p_level text, p_private boolean)
returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  v_room uuid;
begin
  -- Замок на профиле: игрок не окажется в двух комнатах из-за двух быстрых нажатий.
  perform 1 from public.profiles where user_id = p_user for update;
  perform public.leave_room(p_user);
  insert into public.rooms (name, level, is_private, code, host_id)
  values (p_name, p_level, p_private, public.new_public_id(), p_user)
  returning id into v_room;
  return v_room;
end;
$$;

-- Ответ: ok, not_found, full, need_code, bad_code, too_many.
create function public.join_room(p_room uuid, p_user uuid, p_code text) returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_room public.rooms;
  v_tries integer;
begin
  perform public.clean_rooms();
  perform 1 from public.profiles where user_id = p_user for update;
  select * into v_room from public.rooms where id = p_room for update;
  if not found then
    return 'not_found';
  end if;
  if v_room.host_id = p_user or v_room.guest_id is not distinct from p_user then
    return 'ok';
  end if;
  if v_room.guest_id is not null then
    return 'full';
  end if;

  if v_room.is_private then
    if p_code is null then
      return 'need_code';
    end if;
    select tries into v_tries from public.room_tries
    where room_id = p_room and user_id = p_user and last_at > now() - interval '10 minutes';
    if coalesce(v_tries, 0) >= 5 then
      return 'too_many';
    end if;
    if p_code <> v_room.code then
      insert into public.room_tries as t (room_id, user_id, tries)
      values (p_room, p_user, 1)
      on conflict (room_id, user_id) do update
        set tries = coalesce(v_tries, 0) + 1, last_at = now();
      return 'bad_code';
    end if;
  end if;

  perform public.leave_room(p_user);
  update public.rooms set guest_id = p_user, guest_seen = now() where id = p_room;
  return 'ok';
end;
$$;

-- Комната глазами игрока и отметка, что он на месте. Код получают только те, кто внутри.
create function public.room_state(p_room uuid, p_user uuid) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_room public.rooms;
  v_host public.profiles;
  v_guest public.profiles;
begin
  update public.rooms
  set
    host_seen = case when host_id = p_user then now() else host_seen end,
    guest_seen = case when guest_id = p_user then now() else guest_seen end
  where id = p_room and (host_id = p_user or guest_id = p_user);
  perform public.clean_rooms();

  select * into v_room from public.rooms where id = p_room;
  if not found then
    return null;
  end if;
  select * into v_host from public.profiles where user_id = v_room.host_id;

  if v_room.host_id <> p_user and v_room.guest_id is distinct from p_user then
    return jsonb_build_object(
      'member', false,
      'name', v_room.name,
      'level', v_room.level,
      'isPrivate', v_room.is_private,
      'host', v_host.nick,
      'full', v_room.guest_id is not null
    );
  end if;

  select * into v_guest from public.profiles where user_id = v_room.guest_id;
  return jsonb_build_object(
    'member', true,
    'name', v_room.name,
    'level', v_room.level,
    'isPrivate', v_room.is_private,
    'code', case when v_room.is_private then v_room.code end,
    'isHost', v_room.host_id = p_user,
    'players', jsonb_build_array(jsonb_build_object(
      'nick', v_host.nick,
      'publicId', v_host.public_id,
      'online', v_room.host_seen > now() - interval '15 seconds'
    )) || case
      when v_room.guest_id is null then '[]'::jsonb
      else jsonb_build_array(jsonb_build_object(
        'nick', v_guest.nick,
        'publicId', v_guest.public_id,
        'online', v_room.guest_seen > now() - interval '15 seconds'
      ))
    end
  );
end;
$$;

revoke execute on function
  public.leave_room(uuid),
  public.clean_rooms(),
  public.list_rooms(uuid),
  public.create_room(uuid, text, text, boolean),
  public.join_room(uuid, uuid, text),
  public.room_state(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.leave_room(uuid),
  public.clean_rooms(),
  public.list_rooms(uuid),
  public.create_room(uuid, text, text, boolean),
  public.join_room(uuid, uuid, text),
  public.room_state(uuid, uuid)
to service_role;

commit;
