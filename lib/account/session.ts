// Сессия игрока лежит в httpOnly-куках: код в браузере прочитать её не может.
import { cookies, headers } from "next/headers";
import { BadRequest } from "@/lib/sudoku/service";
import {
  fetchUser,
  isConfigured,
  publicKeys,
  refreshTokens,
  signInAsGuest,
  SupabaseError,
  type Tokens,
  type User,
} from "@/lib/supabase/api";
import { verifyToken } from "./token";

const ACCESS = "sudoku_access";
const REFRESH = "sudoku_refresh";

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

const YEAR = 60 * 60 * 24 * 365;

export type Session = { user: User; token: string };

export async function clientIp(): Promise<string | null> {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || null;
}

export async function saveSession(tokens: Tokens): Promise<Session> {
  const jar = await cookies();
  jar.set(ACCESS, tokens.access_token, { ...cookieOptions, maxAge: YEAR });
  jar.set(REFRESH, tokens.refresh_token, { ...cookieOptions, maxAge: YEAR });
  return { user: tokens.user, token: tokens.access_token };
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(ACCESS);
  jar.delete(REFRESH);
}

/** Срок токена нужен только чтобы вовремя его обновить. Подлинность проверяет Supabase. */
function isFresh(token: string): boolean {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return exp * 1000 > Date.now() + 30_000;
  } catch {
    return false;
  }
}

/** Обычно хватает проверки подписи. Если не вышло, решает Supabase. */
async function userFor(token: string): Promise<User> {
  const claims = verifyToken(token, await publicKeys().catch(() => []));
  return claims ? { id: claims.sub, is_anonymous: claims.is_anonymous } : fetchUser(token);
}

/**
 * Текущий игрок или null. Если Supabase не отвечает, бросает ошибку, а не считает
 * игрока вышедшим: иначе короткий сбой стоил бы гостю аккаунта.
 */
export async function getSession(): Promise<Session | null> {
  if (!isConfigured()) return null;
  const jar = await cookies();
  const access = jar.get(ACCESS)?.value;
  const refresh = jar.get(REFRESH)?.value;

  if (access && isFresh(access)) {
    try {
      return { user: await userFor(access), token: access };
    } catch (error) {
      if (!(error instanceof SupabaseError && error.sessionIsDead)) throw error;
    }
  }
  if (!refresh) return null;
  try {
    return await saveSession(await refreshTokens(refresh, await clientIp()));
  } catch (error) {
    if (!(error instanceof SupabaseError && error.sessionIsDead)) throw error;
    await clearSession();
    return null;
  }
}

export const getOrCreateSession = async (): Promise<Session> =>
  (await getSession()) ?? saveSession(await signInAsGuest(await clientIp()));

/** Для действий, которые без аккаунта невозможны. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new BadRequest("No account");
  return session;
}
