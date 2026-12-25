import { getSession } from "@/lib/account/session";
import { BadRequest } from "@/lib/sudoku/service";
import { isTicketValid, makeTicket } from "@/lib/sudoku/ticket";
import { isConfigured, ownsPuzzle } from "@/lib/supabase/api";

const secret = () => process.env.SUPABASE_SECRET_KEY!;

export const ticketFor = (puzzle: string) =>
  isConfigured() ? makeTicket(puzzle, secret()) : undefined;

/** Пропускает только поля, выданные для одиночной игры. Вызывать после проверки поля. */
export async function requireSolo(input: unknown) {
  if (!isConfigured()) return;
  const { puzzle, ticket } = input as { puzzle: string; ticket?: unknown };
  if (isTicketValid(ticket, puzzle, secret())) return;
  // Партии, начатые до появления меток, записаны в базе.
  const session = await getSession();
  if (session && (await ownsPuzzle(session.user.id, puzzle))) return;
  throw new BadRequest("Unknown puzzle");
}
