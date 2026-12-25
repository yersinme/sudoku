"use client";

import { useCallback, useEffect, useState } from "react";
import { loadAccount } from "@/lib/account/client";
import { post } from "@/lib/game/client";
import type { Level } from "@/lib/sudoku/levels";
import type { JoinResult, RoomListItem, RoomState } from "./types";

export const fetchRooms = async () =>
  (await post<{ rooms: RoomListItem[] }>("/api/rooms/list", {})).rooms;

export const fetchRoom = async (id: string) =>
  (await post<{ room: RoomState | null }>("/api/rooms/state", { id })).room;

export const createRoom = async (name: string, level: Level, isPrivate: boolean) =>
  (await post<{ id: string }>("/api/rooms/create", { name, level, isPrivate })).id;

export const joinRoom = async (id: string, code?: string) =>
  (await post<{ result: JoinResult }>("/api/rooms/join", { id, code })).result;

export const leaveRoom = () => post("/api/rooms/leave", {});

export const JOIN_ERRORS: Record<Exclude<JoinResult, "ok">, string> = {
  not_found: "Этой комнаты уже нет.",
  full: "В комнате уже двое.",
  need_code: "Введите код из 6 знаков.",
  bad_code: "Код не подошёл.",
  too_many: "Слишком много попыток. Подождите 10 минут.",
};

type Live<T> = { data: T | undefined; failed: boolean };

/**
 * Держит данные свежими: спрашивает сервер каждые 3 секунды, пока вкладка открыта.
 * fetcher должен быть постоянной функцией.
 */
export function useLive<T>(fetcher: () => Promise<T>) {
  const [live, setLive] = useState<Live<T>>({ data: undefined, failed: false });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = async () => {
      clearTimeout(timer);
      try {
        await loadAccount();
        const data = await fetcher();
        if (!stopped) setLive({ data, failed: false });
      } catch {
        if (!stopped) setLive((last) => ({ ...last, failed: true }));
      }
      if (!stopped && !document.hidden) timer = setTimeout(run, 3000);
    };
    const onVisible = () => {
      if (!document.hidden) void run();
      else clearTimeout(timer);
    };

    void run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetcher, round]);

  const refresh = useCallback(() => setRound((n) => n + 1), []);
  return { ...live, refresh };
}
