"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadAccount } from "@/lib/account/client";
import { post } from "@/lib/game/client";
import type { Level } from "@/lib/sudoku/levels";
import type { JoinResult, MoveReply, RoomListItem, RoomState } from "./types";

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

export const sendReady = async (id: string, ready: boolean, level: Level) =>
  (await post<{ room: RoomState | null }>("/api/rooms/ready", { id, ready, level })).room;

export const sendMove = (id: string, battle: string, cell: number, value: number) =>
  post<MoveReply>("/api/rooms/move", { id, battle, cell, value });

type Live<T> = { data: T | undefined; failed: boolean };
type Options<T> = {
  /** Через сколько спросить снова. */
  delay?: (data: T | undefined) => number;
  /** Спрашивать ли, пока вкладка свёрнута. */
  inBackground?: (data: T | undefined) => boolean;
  /** Как соединить старые данные с новыми. */
  merge?: (now: T | undefined, next: T) => T;
};

/** Держит данные свежими, регулярно спрашивая сервер. Все функции должны быть постоянными. */
export function useLive<T>(fetcher: () => Promise<T>, options: Options<T> = {}) {
  const { delay, inBackground, merge } = options;
  const [live, setLive] = useState<Live<T>>({ data: undefined, failed: false });
  const runner = useRef(() => {});

  const apply = useCallback(
    (next: T) =>
      setLive((last) => ({ data: merge ? merge(last.data, next) : next, failed: false })),
    [merge],
  );

  useEffect(() => {
    let stopped = false;
    let running = false;
    let again = false;
    let latest: T | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = async () => {
      if (running) {
        // Текущий ответ может быть уже устаревшим: спросим ещё раз сразу после него.
        again = true;
        return;
      }
      running = true;
      clearTimeout(timer);
      try {
        await loadAccount();
        latest = await fetcher();
        if (!stopped) apply(latest);
      } catch {
        if (!stopped) setLive((last) => ({ ...last, failed: true }));
      }
      running = false;
      if (again && !stopped) {
        again = false;
        void run();
        return;
      }
      if (!stopped && (!document.hidden || inBackground?.(latest))) {
        timer = setTimeout(run, delay?.(latest) ?? 3000);
      }
    };
    const onVisible = () => {
      if (!document.hidden) void run();
    };

    runner.current = () => void run();
    void run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetcher, apply, delay, inBackground]);

  const refresh = useCallback(() => runner.current(), []);
  return { ...live, apply, refresh };
}
