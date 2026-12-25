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

type RoomBase = { name: string; level: Level; isPrivate: boolean };
export type RoomPlayer = { nick: string; publicId: string; online: boolean };
export type RoomInside = RoomBase & {
  member: true;
  /** Есть только у закрытой комнаты. */
  code: string | null;
  isHost: boolean;
  /** Первый всегда хозяин. */
  players: RoomPlayer[];
};
export type RoomOutside = RoomBase & { member: false; host: string; full: boolean };
export type RoomState = RoomInside | RoomOutside;

export type JoinResult = "ok" | "not_found" | "full" | "need_code" | "bad_code" | "too_many";
