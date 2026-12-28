// Метка одиночного поля. Проверка и подсказки отвечают только по полям с меткой,
// поэтому поле из батла через них не решить.
import { createHmac, timingSafeEqual } from "node:crypto";

/** solo: партия записана в базе. free: играют без аккаунта, считать подсказки негде. */
export type TicketKind = "solo" | "free";

export function makeTicket(puzzle: string, secret: string, kind: TicketKind = "solo"): string {
  return createHmac("sha256", secret).update(`${kind}:${puzzle}`).digest("base64url");
}

export function isTicketValid(
  ticket: unknown,
  puzzle: string,
  secret: string,
  kind: TicketKind = "solo",
): boolean {
  if (typeof ticket !== "string") return false;
  const expected = Buffer.from(makeTicket(puzzle, secret, kind));
  const actual = Buffer.from(ticket);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
