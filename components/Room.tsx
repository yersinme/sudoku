"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  fetchRoom,
  JOIN_ERRORS,
  joinRoom,
  leaveRoom,
  sendReady,
  useLive,
} from "@/lib/rooms/client";
import { cleanCode } from "@/lib/rooms/input";
import { newerRoom } from "@/lib/rooms/merge";
import type { RoomInside, RoomOutside, RoomPlayer, RoomState } from "@/lib/rooms/types";
import { LEVEL_INFO } from "@/lib/sudoku/levels";
import { Battle } from "./Battle";
import { CodeForm } from "./CodeForm";
import { InviteFriends } from "./InviteFriends";
import { Icon } from "./Icon";
import { Tile } from "./Tile";

const cardClass = "rounded-3xl bg-white p-5 text-ink";

const inBattle = (room: RoomState | null | undefined) =>
  Boolean(room?.member && room.battle && !room.battle.result);

// Вдвоём обновляемся чаще: соперник должен видеть «Готов» и прогресс без задержки.
const LIVE = {
  delay: (room: RoomState | null | undefined) =>
    room?.member && room.players.length === 2 ? 1000 : 3000,
  inBackground: inBattle,
  merge: newerRoom,
};

export function Room({ id }: { id: string }) {
  const fetcher = useCallback(() => fetchRoom(id), [id]);
  const { data: room, failed, apply, refresh } = useLive(fetcher, LIVE);
  // Законченный батл виден, пока игрок сам не вернётся в комнату.
  const [closed, setClosed] = useState<string | null>(null);

  if (room?.member && room.battle && room.battle.id !== closed) {
    const { battle } = room;
    return (
      <Battle
        key={battle.id}
        roomId={id}
        room={room}
        battle={battle}
        failed={failed}
        apply={apply}
        refresh={refresh}
        onClose={() => setClosed(battle.id)}
      />
    );
  }

  return (
    <div className="stage" data-level={room?.level ?? "medium"}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-5 pt-4 pb-8">
        <header className="flex items-center gap-3">
          <Link
            href="/rooms"
            aria-label="К списку комнат"
            className="chunky flex size-12 shrink-0 items-center justify-center"
          >
            <Icon name="back" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-black">{room?.name ?? "Комната"}</h1>
            {room && (
              <p>
                {LEVEL_INFO[room.level].name}, {room.isPrivate ? "вход по коду" : "открытая"}
              </p>
            )}
          </div>
        </header>

        {failed && (
          <p role="alert" className={cardClass}>
            Нет связи с сервером. Пробуем снова.
          </p>
        )}
        {room === undefined && !failed && <p className="font-bold">Заходим в комнату…</p>}
        {room === null && (
          <div className={`${cardClass} text-center`}>
            <p className="text-xl font-extrabold">Этой комнаты уже нет</p>
            <Link href="/rooms" className="chunky chunky-gold mt-5 block py-4">
              Посмотреть другие
            </Link>
          </div>
        )}
        {room && (room.member ? (
          <Inside id={id} room={room} apply={apply} />
        ) : (
          <Outside id={id} room={room} onJoined={refresh} />
        ))}
      </main>
    </div>
  );
}

/** Пришли по ссылке, но ещё не внутри. */
function Outside({ id, room, onJoined }: { id: string; room: RoomOutside; onJoined: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Код в приглашении стоит после #, поэтому не попадает на сервер вместе с адресом.
  const [invite] = useState(() => cleanCode(window.location.hash.slice(1)));

  const enter = async () => {
    setBusy(true);
    try {
      const result = await joinRoom(id, invite ?? undefined);
      if (result === "ok") {
        window.history.replaceState(null, "", window.location.pathname);
        return onJoined();
      }
      setError(JOIN_ERRORS[result]);
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
    }
    setBusy(false);
  };

  return (
    <section className={cardClass}>
      <p className="text-xl font-extrabold break-words">Вас ждёт {room.host}</p>
      {room.full ? (
        <p className="mt-2">Но в комнате уже двое. Загляните позже.</p>
      ) : room.isPrivate && !invite ? (
        <div className="mt-4">
          <CodeForm roomId={id} onJoined={onJoined} />
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={enter}
          className="chunky chunky-gold mt-5 w-full py-4 text-lg"
        >
          Войти в комнату
        </button>
      )}
      {error && (
        <p role="alert" className="mt-4 text-bad">
          {error}
        </p>
      )}
    </section>
  );
}

function Seat({ player, digit, role }: { player?: RoomPlayer; digit: number; role: string }) {
  if (!player) {
    return (
      <li className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-slate-300 p-3">
        <span className="size-14 shrink-0 rounded-xl bg-slate-200" />
        <p className="font-bold text-muted">Ждём соперника</p>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-4 rounded-2xl border-2 border-slate-200 p-3">
      <Tile digit={digit} className="pop size-14 shrink-0 text-3xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-extrabold">{player.nick}</p>
        <p className="text-sm text-muted">
          {role}, {player.online ? "на месте" : "отошёл"}
        </p>
      </div>
      {player.ready && player.online && (
        <span className="rounded-full bg-gold px-3 py-1 text-sm font-extrabold">Готов</span>
      )}
      <span
        aria-hidden
        className={`size-3.5 shrink-0 rounded-full ${player.online ? "bg-[#0d7a58]" : "bg-slate-300"}`}
      />
    </li>
  );
}

type InsideProps = { id: string; room: RoomInside; apply: (room: RoomState | null) => void };

function Inside({ id, room, apply }: InsideProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [host, guest] = room.players;
  const me = room.isHost ? host : guest;

  const toggleReady = async () => {
    setBusy(true);
    try {
      apply(await sendReady(id, !me?.ready, room.level));
      setError("");
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
    }
    setBusy(false);
  };

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const invite = async () => {
    const url = `${window.location.origin}/rooms/${id}${room.code ? `#${room.code}` : ""}`;
    // На телефоне открываем меню «Поделиться», на компьютере копируем ссылку.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: "Судоку", text: `Заходи в комнату «${room.name}»`, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("Не получилось скопировать. Скопируйте адрес страницы из браузера.");
    }
  };

  const leave = async () => {
    setLeaving(true);
    try {
      await leaveRoom();
      router.push("/rooms");
    } catch {
      setError("Не получилось выйти. Попробуйте ещё раз.");
      setLeaving(false);
    }
  };

  return (
    <>
      <section aria-label="Игроки" className={cardClass}>
        <ul className="grid grid-cols-1 gap-3">
          <Seat player={host} digit={7} role="Хозяин" />
          <Seat player={guest} digit={2} role="Соперник" />
        </ul>
      </section>

      {!guest && (
        <section className={cardClass}>
          {room.code && (
            <>
              <p className="text-center text-muted">Код комнаты</p>
              <p className="mb-4 text-center text-4xl font-black tracking-[0.15em]">{room.code}</p>
            </>
          )}
          <button
            type="button"
            onClick={invite}
            className="chunky chunky-gold w-full py-4 text-lg"
          >
            {copied ? "Ссылка скопирована" : "Пригласить по ссылке"}
          </button>
          {room.code && (
            <p className="mt-4 text-center text-sm text-muted">
              В ссылке уже есть код: другу не придётся его вводить.
            </p>
          )}
        </section>
      )}
      {!guest && <InviteFriends />}

      {guest && (
        <div className="text-center">
          <button
            type="button"
            disabled={busy}
            aria-pressed={Boolean(me?.ready)}
            onClick={toggleReady}
            className={`chunky w-full rounded-3xl py-5 text-2xl font-black ${me?.ready ? "" : "chunky-gold"}`}
          >
            {me?.ready ? "Отменить" : "Готов"}
          </button>
          <p className="mt-4 text-balance">
            {me?.ready
              ? "Ждём, когда соперник нажмёт «Готов»."
              : "Побеждает, кто первым решит поле. Три ошибки, и вы проиграли."}
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className={`${cardClass} text-bad`}>
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={leaving}
        onClick={leave}
        className="mt-auto self-center py-3 font-bold underline underline-offset-4"
      >
        Выйти из комнаты
      </button>
    </>
  );
}
