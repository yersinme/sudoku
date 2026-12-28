"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useAccount } from "@/lib/account/client";
import { fetchRooms, JOIN_ERRORS, joinRoom, useLive } from "@/lib/rooms/client";
import type { RoomListItem } from "@/lib/rooms/types";
import { LEVEL_INFO } from "@/lib/sudoku/levels";
import { CodeForm } from "./CodeForm";
import { CreateRoom } from "./CreateRoom";
import { Icon } from "./Icon";
import { Tile } from "./Tile";

export function Rooms() {
  const { status, account } = useAccount();
  return (
    <div className="stage" data-level="medium">
      <main className="mx-auto max-w-md px-5 pt-8 pb-32">
        <h1 className="text-4xl font-black tracking-tight">Комнаты</h1>
        {status === "loading" && <p className="mt-6 font-bold">Загружаем…</p>}
        {(status === "off" || status === "error") && (
          <p className="mt-6 rounded-3xl bg-white p-5 text-ink">
            Для комнат нужен аккаунт, а он сейчас недоступен. Попробуйте зайти позже или{" "}
            <Link href="/" className="font-bold underline underline-offset-4">
              сыграйте одни
            </Link>
            .
          </p>
        )}
        {account && <RoomList nick={account.nick} />}
      </main>
    </div>
  );
}

function RoomList({ nick }: { nick: string }) {
  const router = useRouter();
  const { data: rooms, failed, refresh } = useLive(fetchRooms);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState<RoomListItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const open = (id: string) => router.push(`/rooms/${id}`);

  const enter = async (room: RoomListItem) => {
    setError("");
    if (room.mine) return open(room.id);
    if (room.isPrivate) {
      setLocked(room);
      dialog.current?.showModal();
      return;
    }
    setBusy(true);
    try {
      const result = await joinRoom(room.id);
      if (result === "ok") return open(room.id);
      setError(JOIN_ERRORS[result]);
      refresh();
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
    }
    setBusy(false);
  };

  return (
    <div className="mt-6">
      {creating ? (
        <CreateRoom nick={nick} onCreated={open} onCancel={() => setCreating(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="chunky chunky-gold w-full rounded-3xl py-5 text-xl font-black"
        >
          Создать комнату
        </button>
      )}

      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-white p-4 font-bold text-bad">
          {error}
        </p>
      )}
      {failed && (
        <p role="alert" className="mt-5 rounded-2xl bg-white p-4 text-ink">
          Не удаётся обновить список комнат. Пробуем снова.
        </p>
      )}

      {rooms?.length === 0 && (
        <div className="mt-10 text-center">
          <div aria-hidden className="flex justify-center gap-2 text-4xl">
            <Tile digit={7} className="size-16 -rotate-6" />
            <Tile digit={2} className="size-16 rotate-6" />
          </div>
          <p className="mt-5 text-xl font-extrabold">Пока нет ни одной комнаты</p>
          <p className="mt-1">Создайте свою и позовите друга.</p>
        </div>
      )}

      <ul className="mt-6 grid grid-cols-1 gap-3">
        {rooms?.map((room) => {
          const full = room.players === 2 && !room.mine;
          return (
            <li key={room.id}>
              <button
                type="button"
                disabled={full || busy}
                onClick={() => enter(room)}
                className="chunky flex w-full items-center gap-4 p-4 text-left"
              >
                <span
                  className="stage-chip flex size-12 shrink-0 items-center justify-center rounded-xl text-white"
                  data-level={room.level}
                >
                  <Icon name={room.isPrivate ? "lock" : "rooms"} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-extrabold">{room.name}</span>
                  <span className="block truncate text-sm font-normal text-muted">
                    {LEVEL_INFO[room.level].name}, {room.isPrivate ? "по коду" : "открытая"},{" "}
                    {room.host}
                  </span>
                </span>
                <span className="shrink-0 text-right font-extrabold">
                  {room.mine ? "Вы здесь" : `${room.players}/2`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => setLocked(null)}
        aria-label="Вход в закрытую комнату"
        className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-3xl bg-white p-6 text-ink backdrop:bg-black/60"
      >
        {locked && (
          <>
            <h2 className="mb-4 text-2xl font-black break-words">{locked.name}</h2>
            <CodeForm roomId={locked.id} onJoined={() => open(locked.id)} />
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="mt-5 w-full font-bold underline underline-offset-4"
            >
              Отмена
            </button>
          </>
        )}
      </dialog>
    </div>
  );
}
