import type { RoomState } from "./types.ts";

/**
 * Ответы сервера могут прийти не по порядку. Старый ответ не должен
 * стереть с поля цифру или вернуть законченный батл.
 */
export function newerRoom(now: RoomState | null | undefined, next: RoomState | null) {
  if (!now?.member || !next?.member || !now.battle || now.battle.id !== next.battle?.id) {
    return next;
  }
  const a = now.battle;
  const b = next.battle;
  const stale =
    b.done + b.mistakes < a.done + a.mistakes ||
    (a.result !== null && b.result === null) ||
    (a.puzzle !== null && b.puzzle === null);
  return stale ? { ...next, battle: a } : next;
}
