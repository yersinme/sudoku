/** Название комнаты: от 2 до 24 знаков. null, если не подходит. */
export function cleanRoomName(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 100) return null;
  const name = value.normalize("NFKC").trim().replace(/\s+/g, " ");
  return /^[\p{L}\p{N}][\p{L}\p{N} _.,!?()'-]{1,23}$/u.test(name) ? name : null;
}

/** Код можно вводить маленькими буквами и с пробелами. */
export function cleanCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const code = value.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z2-9]{6}$/.test(code) ? code : null;
}

export const isRoomId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
