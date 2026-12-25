-- Шаг 2: профили, игры и рекорды.
-- Выполнить один раз: Supabase, раздел SQL Editor, вставить весь файл, Run.
-- Всё идёт одной транзакцией: при ошибке в базе ничего не изменится.
begin;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  public_id text not null unique check (public_id ~ '^[A-Z2-9]{6}$'),
  nick text not null check (char_length(nick) between 2 and 16),
  created_at timestamptz not null default now()
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  level text not null check (level in ('easy', 'medium', 'hard', 'expert')),
  puzzle text not null check (puzzle ~ '^[0-9]{81}$'),
  hints integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  elapsed_ms bigint,
  is_record boolean
);
create index games_user_idx on public.games (user_id, created_at);

create table public.records (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  level text not null check (level in ('easy', 'medium', 'hard', 'expert')),
  best_ms bigint,
  solved integer not null default 0,
  primary key (user_id, level)
);

-- RLS включён, а политик нет: с публичным ключом нельзя ни прочитать, ни изменить ничего.
-- С таблицами работает только наш сервер по секретному ключу.
alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.records enable row level security;

revoke all on public.profiles, public.games, public.records from public, anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.profiles, public.games, public.records to service_role;

-- Короткий ID без похожих знаков (нет I, L, O, 0, 1).
create function public.new_public_id() returns text
language sql volatile set search_path = ''
as $$
  select string_agg(
    substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::integer, 1), ''
  )
  from generate_series(1, 6);
$$;

-- Профиль и рекорды. При первом обращении создаёт профиль.
create function public.get_account(p_user uuid) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_id text;
begin
  select * into v_profile from public.profiles where user_id = p_user;
  while v_profile.user_id is null loop
    v_id := public.new_public_id();
    insert into public.profiles (user_id, public_id, nick)
    values (p_user, v_id, 'Игрок ' || v_id)
    on conflict do nothing;
    select * into v_profile from public.profiles where user_id = p_user;
  end loop;

  return jsonb_build_object(
    'publicId', v_profile.public_id,
    'nick', v_profile.nick,
    'records', (
      select coalesce(
        jsonb_object_agg(r.level, jsonb_build_object('best', r.best_ms, 'solved', r.solved)),
        '{}'::jsonb
      )
      from public.records r
      where r.user_id = p_user
    )
  );
end;
$$;

create function public.set_nick(p_user uuid, p_nick text) returns text
language sql volatile set search_path = ''
as $$
  update public.profiles set nick = p_nick where user_id = p_user returning nick;
$$;

create function public.start_game(p_user uuid, p_level text, p_puzzle text) returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  v_game uuid;
begin
  -- Брошенные партии не копим.
  delete from public.games
  where user_id = p_user and finished_at is null and created_at < now() - interval '30 days';

  insert into public.games (user_id, level, puzzle)
  values (p_user, p_level, p_puzzle)
  returning id into v_game;
  return v_game;
end;
$$;

create function public.use_hint(p_game uuid, p_user uuid, p_puzzle text) returns boolean
language plpgsql volatile set search_path = ''
as $$
begin
  update public.games set hints = hints + 1
  where id = p_game and user_id = p_user and puzzle = p_puzzle and finished_at is null;
  return found;
end;
$$;

-- Засчитывает решённое поле. Повторный вызов ничего не добавляет.
-- Возвращает null, если такой партии у игрока нет.
create function public.finish_game(p_game uuid, p_user uuid, p_puzzle text, p_elapsed bigint)
returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_game public.games;
  v_record public.records;
  v_ms bigint;
  v_is_record boolean;
begin
  select * into v_game from public.games
  where id = p_game and user_id = p_user and puzzle = p_puzzle
  for update;
  if not found then
    return null;
  end if;

  select * into v_record from public.records
  where user_id = p_user and level = v_game.level;

  if v_game.finished_at is null then
    -- Время не может быть больше, чем прошло с выдачи поля.
    v_ms := greatest(
      1000,
      least(p_elapsed, floor(extract(epoch from now() - v_game.created_at) * 1000)::bigint)
    );
    v_is_record := v_game.hints = 0 and (v_record.best_ms is null or v_ms < v_record.best_ms);

    insert into public.records as r (user_id, level, best_ms, solved)
    values (p_user, v_game.level, case when v_game.hints = 0 then v_ms end, 1)
    on conflict (user_id, level) do update
      set solved = r.solved + 1, best_ms = least(r.best_ms, excluded.best_ms)
    returning * into v_record;

    update public.games
    set finished_at = now(), elapsed_ms = v_ms, is_record = v_is_record
    where id = p_game;
  else
    v_is_record := v_game.is_record;
  end if;

  return jsonb_build_object(
    'isRecord', v_is_record, 'best', v_record.best_ms, 'solved', v_record.solved
  );
end;
$$;

revoke execute on function
  public.new_public_id(),
  public.get_account(uuid),
  public.set_nick(uuid, text),
  public.start_game(uuid, text, text),
  public.use_hint(uuid, uuid, text),
  public.finish_game(uuid, uuid, text, bigint)
from public, anon, authenticated;

grant execute on function
  public.new_public_id(),
  public.get_account(uuid),
  public.set_nick(uuid, text),
  public.start_game(uuid, text, text),
  public.use_hint(uuid, uuid, text),
  public.finish_game(uuid, uuid, text, bigint)
to service_role;

commit;
