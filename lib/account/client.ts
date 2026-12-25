"use client";

import { useSyncExternalStore } from "react";
import { post } from "@/lib/game/client";
import { adoptOwner, saveRecord, type LevelRecord } from "@/lib/game/storage";
import { LEVELS, type Level } from "@/lib/sudoku/levels";

export type Account = { publicId: string; nick: string; saved: boolean };

type State = {
  /** off: Supabase не подключён, игра хранит всё в браузере. */
  status: "loading" | "off" | "ready" | "error";
  account: Account | null;
};
type Reply =
  | { enabled: false }
  | (Account & { enabled: true; records: Partial<Record<Level, LevelRecord>> });

const INITIAL: State = { status: "loading", account: null };
let state = INITIAL;
let request: Promise<State> | null = null;
const listeners = new Set<() => void>();

function update(next: State): State {
  state = next;
  listeners.forEach((listener) => listener());
  return next;
}

async function load(): Promise<State> {
  try {
    const reply = await post<Reply>("/api/account", {});
    if (!reply.enabled) return update({ status: "off", account: null });
    const { publicId, nick, saved, records } = reply;
    // Рекорды в браузере становятся копией тех, что лежат в базе.
    adoptOwner(publicId);
    for (const level of LEVELS) saveRecord(level, records[level] ?? { best: null, solved: 0 });
    return update({ status: "ready", account: { publicId, nick, saved } });
  } catch {
    request = null;
    return update({ status: "error", account: null });
  }
}

/** Один запрос на всю страницу, чтобы не создать двух гостей сразу. */
export const loadAccount = () => (request ??= load());

export function retryAccount() {
  update(INITIAL);
  void loadAccount();
}

export async function changeNick(nick: string) {
  const reply = await post<{ nick: string }>("/api/account/nick", { nick });
  if (state.account) update({ ...state, account: { ...state.account, nick: reply.nick } });
}

export async function goToGoogle(mode: "link" | "login") {
  const { url } = await post<{ url: string }>("/api/auth/google", { mode });
  window.location.assign(url);
}

export async function logOut() {
  await post("/api/auth/logout", {});
  // Полная перезагрузка: сервер создаст нового гостя.
  window.history.replaceState(null, "", "/profile");
  window.location.reload();
}

export const useAccount = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => INITIAL,
  );
