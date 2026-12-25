/** Приводит ник к аккуратному виду. Возвращает null, если ник не подходит. */
export function cleanNick(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 100) return null;
  const nick = value.normalize("NFKC").trim().replace(/\s+/g, " ");
  return /^[\p{L}\p{N}][\p{L}\p{N} _.-]{1,15}$/u.test(nick) ? nick : null;
}
