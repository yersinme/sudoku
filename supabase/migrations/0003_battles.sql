-- Шаг 4: батл один на один.
-- Выполнить один раз после 0002: Supabase, раздел SQL Editor, вставить весь файл, Run.
begin;

create table public.battles (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms (id) on delete set null,
  level text not null,
  puzzle text not null check (puzzle ~ '^[0-9]{81}$'),
  -- Решение не покидает базу: ни одна функция его не возвращает.
  solution text not null check (solution ~ '^[1-9]{81}$'),
  total integer not null,
  starts_at timestamptz not null,
  finished_at timestamptz,
  winner_id uuid references public.profiles (user_id) on delete set null,
  reason text check (reason in ('solved', 'mistakes', 'away', 'left'))
);
create index battles_room_idx on public.battles (room_id);

create table public.battle_players (
  battle_id uuid not null references public.battles (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  board text not null,
  done integer not null default 0,
  mistakes integer not null default 0,
  primary key (battle_id, user_id)
);

alter table public.battles enable row level security;
alter table public.battle_players enable row level security;
revoke all on public.battles, public.battle_players from public, anon, authenticated;
grant select, insert, update, delete on public.battles, public.battle_players to service_role;

alter table public.rooms
  add column host_ready boolean not null default false,
  add column guest_ready boolean not null default false,
  add column battle_id uuid references public.battles (id) on delete set null;

-- Завершает батл. Уже завершённый не меняет.
create function public.end_battle(p_battle uuid, p_loser uuid, p_reason text) returns void
language sql volatile set search_path = ''
as $$
  update public.battles b
  set
    finished_at = now(),
    reason = p_reason,
    winner_id = (
      select p.user_id from public.battle_players p
      where p.battle_id = b.id and p.user_id <> p_loser
    )
  where b.id = p_battle and b.finished_at is null;
$$;

-- Кого нет дольше 60 секунд, тот проиграл. Если пропали оба, проиграл ушедший раньше.
create function public.settle_battle(p_room uuid) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_room public.rooms;
begin
  select * into v_room from public.rooms where id = p_room;
  if v_room.battle_id is null or v_room.guest_id is null then
    return;
  end if;
  if least(v_room.host_seen, v_room.guest_seen) < now() - interval '60 seconds' then
    perform public.end_battle(
      v_room.battle_id,
      case when v_room.host_seen < v_room.guest_seen then v_room.host_id else v_room.guest_id end,
      'away'
    );
  end if;
end;
$$;

-- Отметка «я здесь».
create function public.touch_room(p_room uuid, p_user uuid) returns void
language sql volatile set search_path = ''
as $$
  update public.rooms
  set
    host_seen = case when host_id = p_user then now() else host_seen end,
    guest_seen = case when guest_id = p_user then now() else guest_seen end
  where id = p_room;
$$;

-- Уйти во время батла значит проиграть.
create or replace function public.leave_room(p_user uuid) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_room public.rooms;
begin
  for v_room in
    select * from public.rooms where host_id = p_user or guest_id = p_user for update
  loop
    if v_room.battle_id is not null then
      perform public.end_battle(v_room.battle_id, p_user, 'left');
    end if;
    if v_room.guest_id = p_user then
      update public.rooms
      set guest_id = null, guest_seen = null, host_ready = false, guest_ready = false
      where id = v_room.id;
    elsif v_room.guest_id is null then
      delete from public.rooms where id = v_room.id;
    else
      update public.rooms
      set
        host_id = guest_id, host_seen = coalesce(guest_seen, now()),
        guest_id = null, guest_seen = null, host_ready = false, guest_ready = false
      where id = v_room.id;
    end if;
  end loop;
end;
$$;

create or replace function public.clean_rooms() returns void
language plpgsql volatile set search_path = ''
as $$
declare
  v_limit timestamptz := now() - interval '5 minutes';
begin
  -- Сначала закончить батлы, иначе они останутся без соперника и без итога.
  perform public.settle_battle(id) from public.rooms
  where guest_id is not null and battle_id is not null and least(host_seen, guest_seen) < v_limit;
  update public.rooms
  set guest_id = null, guest_seen = null, host_ready = false, guest_ready = false
  where guest_id is not null and guest_seen < v_limit;
  delete from public.rooms where host_seen < v_limit and guest_id is null;
  update public.rooms
  set
    host_id = guest_id, host_seen = guest_seen,
    guest_id = null, guest_seen = null, host_ready = false, guest_ready = false
  where host_seen < v_limit and guest_id is not null;
end;
$$;

create or replace function public.join_room(p_room uuid, p_user uuid, p_code text) returns text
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
  -- Новая пара начинает с чистого листа.
  update public.rooms
  set
    guest_id = p_user, guest_seen = now(),
    host_ready = false, guest_ready = false, battle_id = null
  where id = p_room;
  return 'ok';
end;
$$;

-- Батл глазами игрока: своё поле целиком, у соперника только прогресс.
create function public.battle_view(p_battle uuid, p_user uuid) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  v_battle public.battles;
  v_me public.battle_players;
  v_rival public.battle_players;
begin
  select * into v_battle from public.battles where id = p_battle;
  select * into v_me from public.battle_players where battle_id = p_battle and user_id = p_user;
  if v_battle.id is null or v_me.user_id is null then
    return null;
  end if;
  select * into v_rival from public.battle_players
  where battle_id = p_battle and user_id <> p_user;

  return jsonb_build_object(
    'id', v_battle.id,
    'startsIn', greatest(0, ceil(extract(epoch from v_battle.starts_at - now()) * 1000)),
    -- До старта поля не видит никто.
    'puzzle', case when now() >= v_battle.starts_at then v_battle.puzzle end,
    'board', case when now() >= v_battle.starts_at then v_me.board end,
    'total', v_battle.total,
    'done', v_me.done,
    'mistakes', v_me.mistakes,
    'rival', jsonb_build_object(
      'nick', (select nick from public.profiles where user_id = v_rival.user_id),
      'done', coalesce(v_rival.done, 0),
      'mistakes', coalesce(v_rival.mistakes, 0)
    ),
    'result', case
      when v_battle.finished_at is null then null
      when v_battle.winner_id = p_user then 'win'
      else 'lose'
    end,
    'reason', v_battle.reason,
    'elapsed', greatest(
      0, floor(extract(epoch from coalesce(v_battle.finished_at, now()) - v_battle.starts_at) * 1000)
    )
  );
end;
$$;

create function public.player_view(p_user uuid, p_seen timestamptz, p_ready boolean) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'nick', p.nick,
    'publicId', p.public_id,
    'online', p_seen > now() - interval '15 seconds',
    'awayFor', floor(extract(epoch from now() - p_seen)),
    'ready', p_ready
  )
  from public.profiles p
  where p.user_id = p_user;
$$;

create function public.room_view(p_room uuid, p_user uuid) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  v_room public.rooms;
begin
  select * into v_room from public.rooms where id = p_room;
  if not found then
    return null;
  end if;
  if v_room.host_id <> p_user and v_room.guest_id is distinct from p_user then
    return jsonb_build_object(
      'member', false,
      'name', v_room.name,
      'level', v_room.level,
      'isPrivate', v_room.is_private,
      'host', (select nick from public.profiles where user_id = v_room.host_id),
      'full', v_room.guest_id is not null
    );
  end if;
  return jsonb_build_object(
    'member', true,
    'name', v_room.name,
    'level', v_room.level,
    'isPrivate', v_room.is_private,
    'code', case when v_room.is_private then v_room.code end,
    'isHost', v_room.host_id = p_user,
    'players',
      jsonb_build_array(public.player_view(v_room.host_id, v_room.host_seen, v_room.host_ready))
      || case
        when v_room.guest_id is null then '[]'::jsonb
        else jsonb_build_array(
          public.player_view(v_room.guest_id, v_room.guest_seen, v_room.guest_ready)
        )
      end,
    'battle', public.battle_view(v_room.battle_id, p_user)
  );
end;
$$;

create or replace function public.room_state(p_room uuid, p_user uuid) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_room public.rooms;
  v_limit timestamptz := now() - interval '5 minutes';
begin
  select * into v_room from public.rooms
  where id = p_room and (host_id = p_user or guest_id = p_user)
  for update;
  if found then
    -- Сначала судим по старым отметкам, потом ставим новую.
    perform public.settle_battle(p_room);
    perform public.touch_room(p_room, p_user);
    if v_room.host_id = p_user and v_room.guest_seen < v_limit then
      update public.rooms
      set guest_id = null, guest_seen = null, host_ready = false, guest_ready = false
      where id = p_room;
    elsif v_room.guest_id = p_user and v_room.host_seen < v_limit then
      update public.rooms
      set
        host_id = guest_id, host_seen = now(),
        guest_id = null, guest_seen = null, host_ready = false, guest_ready = false
      where id = p_room;
    end if;
  end if;
  return public.room_view(p_room, p_user);
end;
$$;

-- «Готов» и «Реванш». Когда готовы оба, создаёт батл с отсчётом.
create function public.set_ready(
  p_room uuid, p_user uuid, p_ready boolean, p_level text, p_puzzle text, p_solution text
) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_room public.rooms;
  v_battle uuid;
  v_rival_ready boolean;
  v_rival_seen timestamptz;
begin
  select * into v_room from public.rooms
  where id = p_room and (host_id = p_user or guest_id = p_user)
  for update;
  if not found or v_room.guest_id is null or v_room.level <> p_level then
    return public.room_view(p_room, p_user);
  end if;
  perform public.settle_battle(p_room);
  perform public.touch_room(p_room, p_user);
  if exists (
    select 1 from public.battles where id = v_room.battle_id and finished_at is null
  ) then
    return public.room_view(p_room, p_user);
  end if;

  if v_room.host_id = p_user then
    v_rival_ready := v_room.guest_ready;
    v_rival_seen := v_room.guest_seen;
  else
    v_rival_ready := v_room.host_ready;
    v_rival_seen := v_room.host_seen;
  end if;
  -- Нажал «Готов» и пропал: без него не начинаем.
  v_rival_ready := v_rival_ready and v_rival_seen > now() - interval '15 seconds';

  if p_ready and v_rival_ready then
    insert into public.battles (room_id, level, puzzle, solution, total, starts_at)
    values (
      p_room, v_room.level, p_puzzle, p_solution,
      length(p_puzzle) - length(replace(p_puzzle, '0', '')),
      now() + interval '5 seconds'
    )
    returning id into v_battle;
    insert into public.battle_players (battle_id, user_id, board)
    values (v_battle, v_room.host_id, p_puzzle), (v_battle, v_room.guest_id, p_puzzle);
    update public.rooms
    set battle_id = v_battle, host_ready = false, guest_ready = false
    where id = p_room;
  else
    update public.rooms
    set
      host_ready = case when host_id = p_user then p_ready else v_rival_ready end,
      guest_ready = case when guest_id = p_user then p_ready else v_rival_ready end
    where id = p_room;
  end if;
  return public.room_view(p_room, p_user);
end;
$$;

-- Ход. ok: true верно, false ошибка, null ход не принят (батл не идёт или клетка занята).
create function public.battle_move(
  p_room uuid, p_user uuid, p_battle uuid, p_cell integer, p_value integer
) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_room public.rooms;
  v_battle public.battles;
  v_me public.battle_players;
  v_ok boolean;
begin
  select * into v_room from public.rooms
  where id = p_room and (host_id = p_user or guest_id = p_user)
  for update;
  if found and v_room.battle_id = p_battle then
    perform public.settle_battle(p_room);
    perform public.touch_room(p_room, p_user);
    select * into v_battle from public.battles where id = p_battle for update;
    select * into v_me from public.battle_players
    where battle_id = p_battle and user_id = p_user;

    if v_me.user_id is not null
      and v_battle.finished_at is null
      and now() >= v_battle.starts_at
      and substr(v_me.board, p_cell + 1, 1) = '0'
    then
      v_ok := substr(v_battle.solution, p_cell + 1, 1) = p_value::text;
      if v_ok then
        update public.battle_players
        set board = overlay(board placing p_value::text from p_cell + 1 for 1), done = done + 1
        where battle_id = p_battle and user_id = p_user;
        if v_me.done + 1 = v_battle.total then
          update public.battles
          set finished_at = now(), winner_id = p_user, reason = 'solved'
          where id = p_battle;
        end if;
      else
        update public.battle_players set mistakes = mistakes + 1
        where battle_id = p_battle and user_id = p_user;
        if v_me.mistakes + 1 >= 3 then
          perform public.end_battle(p_battle, p_user, 'mistakes');
        end if;
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_ok, 'room', public.room_view(p_room, p_user));
end;
$$;

-- Было ли это поле выдано игроку для одиночной игры.
create function public.owns_puzzle(p_user uuid, p_puzzle text) returns boolean
language sql stable set search_path = ''
as $$
  select exists (select 1 from public.games where user_id = p_user and puzzle = p_puzzle);
$$;

revoke execute on function
  public.end_battle(uuid, uuid, text),
  public.settle_battle(uuid),
  public.touch_room(uuid, uuid),
  public.battle_view(uuid, uuid),
  public.player_view(uuid, timestamptz, boolean),
  public.room_view(uuid, uuid),
  public.set_ready(uuid, uuid, boolean, text, text, text),
  public.battle_move(uuid, uuid, uuid, integer, integer),
  public.owns_puzzle(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.end_battle(uuid, uuid, text),
  public.settle_battle(uuid),
  public.touch_room(uuid, uuid),
  public.battle_view(uuid, uuid),
  public.player_view(uuid, timestamptz, boolean),
  public.room_view(uuid, uuid),
  public.set_ready(uuid, uuid, boolean, text, text, text),
  public.battle_move(uuid, uuid, uuid, integer, integer),
  public.owns_puzzle(uuid, text)
to service_role;

commit;
