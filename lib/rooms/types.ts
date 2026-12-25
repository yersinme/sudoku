import type { Level } from "../sudoku/levels.ts";

export type RoomListItem = {
  id: string;
  name: string;
  level: Level;
  isPrivate: boolean;
  host: string;
  players: 1 | 2;
  mine: boolean;
};

export type BattleState = {
  id: string;
  /** Сколько миллисекунд до старта. */
  startsIn: number;
  /** null, пока идёт отсчёт. */
  puzzle: string | null;
  board: string | null;
  total: number;
  done: number;
  mistakes: number;
  rival: { nick: string | null; done: number; mistakes: number };
  result: "win" | "lose" | null;
  reason: "solved" | "mistakes" | "away" | "left" | null;
  elapsed: number;
};

type RoomBase = { name: string; level: Level; isPrivate: boolean };
export type RoomPlayer = {
  nick: string;
  publicId: string;
  online: boolean;
  /** Сколько секунд игрока не слышно. */
  awayFor?: number;
  ready?: boolean;
};
export type RoomInside = RoomBase & {
  member: true;
  /** Есть только у закрытой комнаты. */
  code: string | null;
  isHost: boolean;
  /** Первый всегда хозяин. */
  players: RoomPlayer[];
  battle?: BattleState | null;
};
export type RoomOutside = RoomBase & { member: false; host: string; full: boolean };
export type RoomState = RoomInside | RoomOutside;

/** ok: true верно, false ошибка, null ход не принят. */
export type MoveReply = { ok: boolean | null; room: RoomState | null };

export type JoinResult = "ok" | "not_found" | "full" | "need_code" | "bad_code" | "too_many";
