// Метка одиночного поля. Проверка и подсказки отвечают только по полям с меткой,
// поэтому поле из батла через них не решить.
import { createHmac, timingSafeEqual } from "node:crypto";

export function makeTicket(puzzle: string, secret: string): string {
  return createHmac("sha256", secret).update(`solo:${puzzle}`).digest("base64url");
}

export function isTicketValid(ticket: unknown, puzzle: string, secret: string): boolean {
  if (typeof ticket !== "string") return false;
  const expected = Buffer.from(makeTicket(puzzle, secret));
  const actual = Buffer.from(ticket);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
