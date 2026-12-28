"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAccount } from "@/lib/account/client";
import { addFriend, removeFriend, searchPlayers } from "@/lib/friends/client";
import { cleanQuery, relationTo } from "@/lib/friends/logic";
import type { AddResult, Friend, FriendsState, Player } from "@/lib/friends/types";
import { createRoom } from "@/lib/rooms/client";
import type { Level } from "@/lib/sudoku/levels";
import { useFriends } from "./FriendsProvider";
import { LevelPicker } from "./LevelPicker";
import { PlayerRow } from "./PlayerRow";

const cardClass = "rounded-3xl bg-white p-5 text-ink";
const smallButton = "chunky shrink-0 px-3.5 py-2.5";
const linkClass = "shrink-0 font-bold underline underline-offset-4";
const OFFLINE = "Нет связи с сервером. Попробуйте ещё раз.";
const ADD_ERRORS: Partial<Record<AddResult, string>> = {
  not_found: "Этого игрока уже нет.",
  limit: "Слишком много заявок без ответа. Отмените часть старых.",
};

export function Friends() {
  const { status, account } = useAccount();
  const { data, failed, refresh } = useFriends();

  // На этом экране ждать очередного обновления не хочется.
  useEffect(() => refresh(), [refresh]);

  return (
    <div className="stage" data-level="hard">
      <main className="mx-auto max-w-md px-5 pt-8 pb-32">
        <h1 className="text-4xl font-black tracking-tight">Друзья</h1>
        {(status === "off" || status === "error") && (
          <p className={`${cardClass} mt-6`}>
            Для друзей нужен аккаунт, а он сейчас недоступен. Попробуйте зайти позже.
          </p>
        )}
        {account && failed && (
          <p role="alert" className={`${cardClass} mt-6`}>
            Не удаётся обновить список друзей. Пробуем снова.
          </p>
        )}
        {status !== "off" && status !== "error" && !data && !failed && (
          <p className="mt-6 font-bold">Загружаем…</p>
        )}
        {account && data && <Lists me={account} data={data} />}
      </main>
    </div>
  );
}

function Lists({ me, data }: { me: Player; data: FriendsState }) {
  const { apply } = useFriends();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [calling, setCalling] = useState<Friend | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(OFFLINE);
    }
    setBusy(false);
  };
  const add = (publicId: string) =>
    run(async () => {
      const { result, state } = await addFriend(publicId);
      apply(state);
      setError(ADD_ERRORS[result] ?? "");
    });
  const remove = (publicId: string) => run(async () => apply(await removeFriend(publicId)));

  const { friends, incoming, outgoing } = data;

  return (
    <div className="mt-6 grid grid-cols-1 gap-4">
      <Search me={me} data={data} busy={busy} onAdd={add} />

      {error && (
        <p role="alert" className="rounded-2xl bg-white p-4 font-bold text-bad">
          {error}
        </p>
      )}

      {incoming.length > 0 && (
        <section aria-label="Заявки вам" className={cardClass}>
          <h2 className="text-xl font-black">Хотят дружить</h2>
          <ul className="mt-1 divide-y divide-slate-200">
            {incoming.map((player) => (
              <PlayerRow key={player.publicId} {...player} note={`ID ${player.publicId}`}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(player.publicId)}
                  className={linkClass}
                >
                  Нет
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => add(player.publicId)}
                  className={`${smallButton} chunky-gold`}
                >
                  Принять
                </button>
              </PlayerRow>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Список друзей" className={cardClass}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-black">Мои друзья</h2>
          {friends.length > 0 && (
            <button type="button" onClick={() => setEditing(!editing)} className={linkClass}>
              {editing ? "Закончить" : "Изменить"}
            </button>
          )}
        </div>
        {friends.length === 0 && (
          <p className="mt-1 text-muted">Пока никого. Найдите друга по нику или ID.</p>
        )}
        <ul className="mt-1 divide-y divide-slate-200">
          {friends.map((friend) => (
            <PlayerRow
              key={friend.publicId}
              {...friend}
              note={!friend.online ? "Не в сети" : friend.busy ? "Играет батл" : "В сети"}
            >
              {editing ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(friend.publicId)}
                  className={`${smallButton} border-2 border-slate-200 text-bad`}
                >
                  Убрать
                </button>
              ) : (
                friend.online &&
                !friend.busy && (
                  <button
                    type="button"
                    onClick={() => setCalling(friend)}
                    className={`${smallButton} chunky-gold`}
                  >
                    Позвать
                  </button>
                )
              )}
            </PlayerRow>
          ))}
        </ul>
      </section>

      {outgoing.length > 0 && (
        <section aria-label="Ваши заявки" className={cardClass}>
          <h2 className="text-xl font-black">Ждём ответа</h2>
          <ul className="mt-1 divide-y divide-slate-200">
            {outgoing.map((player) => (
              <PlayerRow key={player.publicId} {...player} note={`ID ${player.publicId}`}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(player.publicId)}
                  className={linkClass}
                >
                  Отменить
                </button>
              </PlayerRow>
            ))}
          </ul>
        </section>
      )}

      {calling && <CallDialog friend={calling} nick={me.nick} onClose={() => setCalling(null)} />}
    </div>
  );
}

type SearchProps = {
  me: Player;
  data: FriendsState;
  busy: boolean;
  onAdd: (publicId: string) => void;
};

function Search({ me, data, busy, onAdd }: SearchProps) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Player[] | null>(null);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = cleanQuery(query);
    setFound(null);
    if (!cleaned) return setError("Введите от 2 до 16 знаков ника или ID целиком.");
    setSearching(true);
    setError("");
    try {
      setFound(await searchPlayers(cleaned));
    } catch {
      setError(OFFLINE);
    }
    setSearching(false);
  };

  return (
    <section aria-label="Поиск игроков" className={cardClass}>
      <form onSubmit={submit}>
        <label htmlFor="friend-query" className="font-bold">
          Ник или ID
        </label>
        <div className="mt-1 flex gap-2 pb-1">
          <input
            id="friend-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={16}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "friend-query-error" : undefined}
            className="w-full min-w-0 rounded-xl border-2 border-slate-300 px-4 py-3 text-lg font-bold outline-offset-0 focus-visible:outline-ink"
          />
          <button type="submit" disabled={searching} className="chunky chunky-gold shrink-0 px-5">
            Найти
          </button>
        </div>
      </form>
      {error && (
        <p id="friend-query-error" role="alert" className="mt-2 text-bad">
          {error}
        </p>
      )}
      <div role="status">
        {found?.length === 0 && <p className="mt-3">Никого не нашли. Проверьте ник или ID.</p>}
        {found && found.length > 0 && (
          <ul className="mt-2 divide-y divide-slate-200">
            {found.map((player) => {
              const relation = relationTo(player.publicId, data);
              return (
                <PlayerRow key={player.publicId} {...player} note={`ID ${player.publicId}`}>
                  {relation === "friend" || relation === "sent" ? (
                    <span className="shrink-0 font-bold text-muted">
                      {relation === "friend" ? "Ваш друг" : "Заявка ушла"}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAdd(player.publicId)}
                      className={`${smallButton} chunky-gold`}
                    >
                      {relation === "received" ? "Принять" : "Добавить"}
                    </button>
                  )}
                </PlayerRow>
              );
            })}
          </ul>
        )}
      </div>
      <p className="mt-3 border-t border-slate-200 pt-3">
        <span className="text-muted">Ваш ID</span>{" "}
        <span className="text-lg font-extrabold tracking-wider">{me.publicId}</span>
      </p>
    </section>
  );
}

type CallProps = { friend: Friend; nick: string; onClose: () => void };

/** Создаёт закрытую комнату и сразу зовёт в неё друга. */
function CallDialog({ friend, nick, onClose }: CallProps) {
  const router = useRouter();
  const { invite } = useFriends();
  const [level, setLevel] = useState<Level>("easy");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => dialog.current?.showModal(), []);

  const call = async () => {
    setBusy(true);
    try {
      const room = await createRoom(nick, level, true);
      // Если приглашение не дошло, в комнате можно позвать ещё раз.
      await invite(friend.publicId);
      router.push(`/rooms/${room}`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="call-title"
      className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-3xl bg-white p-6 text-ink backdrop:bg-black/60"
    >
      <h2 id="call-title" className="text-2xl font-black">
        Позвать в батл
      </h2>
      <p className="text-lg break-words">{friend.nick}</p>
      <LevelPicker level={level} onChange={setLevel} />
      {failed && (
        <p role="alert" className="mt-3 text-bad">
          {OFFLINE}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3 pb-1">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="chunky border-2 border-slate-200 py-3.5"
        >
          Отмена
        </button>
        <button type="button" disabled={busy} onClick={call} className="chunky chunky-gold py-3.5">
          Позвать
        </button>
      </div>
    </dialog>
  );
}
