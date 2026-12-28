import { getSession } from "@/lib/account/session";
import { HINT_LIMIT } from "@/lib/sudoku/levels";
import { BadRequest } from "@/lib/sudoku/service";
import { isTicketValid, makeTicket, type TicketKind } from "@/lib/sudoku/ticket";
import { countHint, isConfigured, openGame, ownsPuzzle } from "@/lib/supabase/api";

const secret = () => process.env.SUPABASE_SECRET_KEY!;

export const ticketFor = (puzzle: string, kind: TicketKind) =>
  isConfigured() ? makeTicket(puzzle, secret(), kind) : undefined;

/** Пропускает только поля, выданные для одиночной игры. Вызывать после проверки поля. */
export async function requireSolo(input: unknown) {
  if (!isConfigured()) return;
  const { puzzle, ticket } = input as { puzzle: string; ticket?: unknown };
  if (isTicketValid(ticket, puzzle, secret())) return;
  if (isTicketValid(ticket, puzzle, secret(), "free")) return;
  // Партии, начатые до появления меток, записаны в базе.
  const session = await getSession();
  if (session && (await ownsPuzzle(session.user.id, puzzle))) return;
  throw new BadRequest("Unknown puzzle");
}

/**
 * Записывает подсказку. false, если они закончились. Партию ищем по полю, а не по номеру
 * из запроса: иначе, не назвав номер, можно было бы брать подсказки без счёта.
 */
export async function takeHint(input: unknown): Promise<boolean> {
  if (!isConfigured()) return true;
  const { puzzle, ticket } = input as { puzzle: string; ticket?: unknown };
  // Без аккаунта предел держит только экран, но такая партия никуда не засчитывается.
  if (isTicketValid(ticket, puzzle, secret(), "free")) return true;

  const session = await getSession();
  if (!session) throw new BadRequest("No account");
  // Если две подсказки попросили разом, вторая увидит чужую запись и посчитает заново.
  for (let attempt = 0; attempt < 5; attempt++) {
    const game = await openGame(session.user.id, puzzle);
    if (!game) throw new BadRequest("Unknown puzzle");
    if (game.hints >= HINT_LIMIT) return false;
    if (await countHint(game.id, game.hints)) return true;
  }
  return false;
}
