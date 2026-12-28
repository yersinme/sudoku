import { post } from "@/lib/game/client";
import type { JoinResult } from "@/lib/rooms/types";
import type { AddResult, FriendsState, InviteResult, Player } from "./types";

export const fetchFriends = () => post<FriendsState>("/api/friends/pulse", {});

export const searchPlayers = async (query: string) =>
  (await post<{ players: Player[] }>("/api/friends/search", { query })).players;

export const addFriend = (publicId: string) =>
  post<{ result: AddResult; state: FriendsState }>("/api/friends/add", { publicId });

export const removeFriend = async (publicId: string) =>
  (await post<{ state: FriendsState }>("/api/friends/remove", { publicId })).state;

export const inviteFriend = async (publicId: string) =>
  (await post<{ result: InviteResult }>("/api/friends/invite", { publicId })).result;

export const acceptInvite = async (room: string) =>
  (await post<{ result: JoinResult }>("/api/friends/accept", { room })).result;

export const declineInvite = (room: string) => post("/api/friends/decline", { room });
