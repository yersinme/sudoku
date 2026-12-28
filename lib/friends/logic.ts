import type { FriendsState, Relation } from "./types.ts";

export const isPublicId = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z2-9]{6}$/.test(value);

/** Ник или ID для поиска, от 2 до 16 знаков. null, если искать нечего. */
export function cleanQuery(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 100) return null;
  const query = value.normalize("NFKC").trim().replace(/\s+/g, " ");
  return /^[\p{L}\p{N}][\p{L}\p{N} _.-]{1,15}$/u.test(query) ? query : null;
}

export function relationTo(publicId: string, state: FriendsState): Relation {
  const has = (list: { publicId: string }[]) => list.some((p) => p.publicId === publicId);
  if (has(state.friends)) return "friend";
  if (has(state.incoming)) return "received";
  return has(state.outgoing) ? "sent" : "none";
}

/** Постоянная цифра игрока для цветной плитки рядом с ником. */
export const digitOf = (publicId: string) =>
  ([...publicId].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 9) + 1;
