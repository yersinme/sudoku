import type { Level } from "../sudoku/levels.ts";

export type Player = { publicId: string; nick: string };
export type Friend = Player & { online: boolean; /** Сейчас играет батл. */ busy: boolean };
export type Invite = { room: string; level: Level; nick: string; at: string };

export type FriendsState = {
  friends: Friend[];
  /** Кто позвал меня. */
  incoming: Player[];
  /** Кого позвал я. */
  outgoing: Player[];
  invites: Invite[];
};

export type AddResult = "sent" | "friend" | "not_found" | "limit";
export type InviteResult = "ok" | "not_friends" | "no_room";
export type Relation = "none" | "friend" | "sent" | "received";
