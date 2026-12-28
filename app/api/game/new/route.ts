import { getSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { ticketFor } from "@/lib/solo";
import { generate } from "@/lib/sudoku/generator";
import { isLevel, type Level } from "@/lib/sudoku/levels";
import { BadRequest } from "@/lib/sudoku/service";
import { startGame } from "@/lib/supabase/api";

/** Записывает партию за игроком. Если база недоступна, играть всё равно можно. */
async function register(level: Level, puzzle: string): Promise<string | null> {
  try {
    const session = await getSession();
    return session && (await startGame(session.user.id, level, puzzle));
  } catch (error) {
    console.error(error);
    return null;
  }
}

export const POST = jsonRoute(async (input) => {
  const level = (input as { level?: unknown } | null)?.level;
  if (!isLevel(level)) throw new BadRequest("Unknown level");
  const puzzle = generate(level);
  const id = await register(level, puzzle);
  return { puzzle, ticket: ticketFor(puzzle, id ? "solo" : "free"), id };
});
