// Запросы к Supabase. Только для сервера: здесь используется секретный ключ.
import type { PublicKey } from "@/lib/account/token";
import type { AddResult, FriendsState, InviteResult, Player } from "@/lib/friends/types";
import type { JoinResult, MoveReply, RoomListItem, RoomState } from "@/lib/rooms/types";
import type { Level } from "@/lib/sudoku/levels";

export class SupabaseError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(`Supabase ${status} ${code}`);
    this.status = status;
    this.code = code;
  }

  /** Supabase ясно сказал, что сессия недействительна (а не просто не ответил). */
  get sessionIsDead() {
    return [400, 401, 403, 404].includes(this.status);
  }
}

export const isConfigured = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

const baseUrl = () => process.env.SUPABASE_URL!.replace(/\/+$/, "");

type Options = { method?: string; body?: unknown; token?: string; ip?: string | null; prefer?: string };

async function call<T>(path: string, { method = "POST", body, token, ip, prefer }: Options): Promise<T> {
  const headers: Record<string, string> = { apikey: process.env.SUPABASE_SECRET_KEY! };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;
  if (token) headers.Authorization = `Bearer ${token}`;
  // Без адреса игрока лимит гостевых входов был бы один на всех.
  if (ip) headers["Sb-Forwarded-For"] = ip;

  let response: Response;
  try {
    response = await fetch(baseUrl() + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new SupabaseError(503, "unreachable");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new SupabaseError(response.status, String(data?.error_code ?? data?.code ?? "unknown"));
  }
  return data as T;
}

export type User = { id: string; is_anonymous?: boolean };
export type Tokens = { access_token: string; refresh_token: string; user: User };

export const signInAsGuest = (ip: string | null) =>
  call<Tokens>("/auth/v1/signup", { body: { data: {} }, ip });

export const refreshTokens = (refresh_token: string, ip: string | null) =>
  call<Tokens>("/auth/v1/token?grant_type=refresh_token", { body: { refresh_token }, ip });

export const fetchUser = (token: string) =>
  call<User>("/auth/v1/user", { method: "GET", token });

export const signOut = (token: string) =>
  call<null>("/auth/v1/logout?scope=local", { token });

export const exchangeCode = (auth_code: string, code_verifier: string, ip: string | null) =>
  call<Tokens>("/auth/v1/token?grant_type=pkce", { body: { auth_code, code_verifier }, ip });

const googleQuery = (redirectTo: string, challenge: string) =>
  new URLSearchParams({
    provider: "google",
    redirect_to: redirectTo,
    code_challenge: challenge,
    code_challenge_method: "s256",
  });

/** Адрес Google, чтобы привязать его к текущему аккаунту. ID и прогресс остаются. */
export async function linkGoogleUrl(token: string, redirectTo: string, challenge: string) {
  const query = googleQuery(redirectTo, challenge);
  query.set("skip_http_redirect", "true");
  const { url } = await call<{ url: string }>(`/auth/v1/user/identities/authorize?${query}`, {
    method: "GET",
    token,
  });
  return url;
}

/** Адрес, чтобы войти в уже сохранённый аккаунт. */
export const loginGoogleUrl = (redirectTo: string, challenge: string) =>
  `${baseUrl()}/auth/v1/authorize?${googleQuery(redirectTo, challenge)}`;

const rpc = <T>(name: string, args: Record<string, unknown>) =>
  call<T>(`/rest/v1/rpc/${name}`, { body: args });

export type LevelResult = { best: number | null; solved: number };
export type AccountRow = {
  publicId: string;
  nick: string;
  records: Partial<Record<Level, LevelResult>>;
};
export type FinishResult = LevelResult & { isRecord: boolean };

export const getAccount = (user: string) => rpc<AccountRow>("get_account", { p_user: user });

export const setNick = (user: string, nick: string) =>
  rpc<string | null>("set_nick", { p_user: user, p_nick: nick });

export const startGame = (user: string, level: Level, puzzle: string) =>
  rpc<string>("start_game", { p_user: user, p_level: level, p_puzzle: puzzle });

/** Незаконченная партия игрока с этим полем. */
export async function openGame(user: string, puzzle: string) {
  const query = new URLSearchParams({
    select: "id,hints",
    user_id: `eq.${user}`,
    puzzle: `eq.${puzzle}`,
    finished_at: "is.null",
    order: "created_at.desc",
    limit: "1",
  });
  const games = await call<{ id: string; hints: number }[]>(`/rest/v1/games?${query}`, {
    method: "GET",
  });
  return games[0] ?? null;
}

/** Прибавляет подсказку, только если их всё ещё столько, сколько мы видели. */
export async function countHint(game: string, seen: number): Promise<boolean> {
  const query = new URLSearchParams({ select: "id", id: `eq.${game}`, hints: `eq.${seen}` });
  const changed = await call<unknown[]>(`/rest/v1/games?${query}`, {
    method: "PATCH",
    body: { hints: seen + 1 },
    prefer: "return=representation",
  });
  return changed.length === 1;
}

export const finishGame = (game: string, user: string, puzzle: string, elapsed: number) =>
  rpc<FinishResult | null>("finish_game", {
    p_game: game,
    p_user: user,
    p_puzzle: puzzle,
    p_elapsed: elapsed,
  });

export const listRooms = (user: string) => rpc<RoomListItem[]>("list_rooms", { p_user: user });

export const createRoom = (user: string, name: string, level: Level, isPrivate: boolean) =>
  rpc<string>("create_room", { p_user: user, p_name: name, p_level: level, p_private: isPrivate });

export const joinRoom = (room: string, user: string, code: string | null) =>
  rpc<JoinResult>("join_room", { p_room: room, p_user: user, p_code: code });

export const roomState = (room: string, user: string) =>
  rpc<RoomState | null>("room_state", { p_room: room, p_user: user });

export const leaveRoom = (user: string) => rpc<null>("leave_room", { p_user: user });

export const setReady = (
  room: string,
  user: string,
  ready: boolean,
  level: Level,
  puzzle: string,
  solution: string,
) =>
  rpc<RoomState | null>("set_ready", {
    p_room: room,
    p_user: user,
    p_ready: ready,
    p_level: level,
    p_puzzle: puzzle,
    p_solution: solution,
  });

export const battleMove = (
  room: string,
  user: string,
  battle: string,
  cell: number,
  value: number,
) =>
  rpc<MoveReply>("battle_move", {
    p_room: room,
    p_user: user,
    p_battle: battle,
    p_cell: cell,
    p_value: value,
  });

export const ownsPuzzle = (user: string, puzzle: string) =>
  rpc<boolean>("owns_puzzle", { p_user: user, p_puzzle: puzzle });

export const friendsPulse = (user: string) => rpc<FriendsState>("friends_pulse", { p_user: user });

export const searchPlayers = (user: string, query: string) =>
  rpc<Player[]>("search_players", { p_user: user, p_query: query });

export const addFriend = (user: string, publicId: string) =>
  rpc<AddResult>("add_friend", { p_user: user, p_public_id: publicId });

export const removeFriend = (user: string, publicId: string) =>
  rpc<null>("remove_friend", { p_user: user, p_public_id: publicId });

export const inviteFriend = (user: string, publicId: string) =>
  rpc<InviteResult>("invite_friend", { p_user: user, p_public_id: publicId });

export const acceptInvite = (user: string, room: string) =>
  rpc<JoinResult>("accept_invite", { p_user: user, p_room: room });

export const declineInvite = (user: string, room: string) =>
  rpc<null>("decline_invite", { p_user: user, p_room: room });

let keys: { list: PublicKey[]; until: number } | null = null;

/** Открытые ключи Supabase для проверки токенов. Меняются редко, поэтому помним 10 минут. */
export async function publicKeys(): Promise<PublicKey[]> {
  if (!keys || keys.until < Date.now()) {
    const reply = await call<{ keys?: PublicKey[] }>("/auth/v1/.well-known/jwks.json", {
      method: "GET",
    });
    keys = { list: reply.keys ?? [], until: Date.now() + 600_000 };
  }
  return keys.list;
}
