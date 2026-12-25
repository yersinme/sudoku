import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isRoomId } from "@/lib/rooms/input";
import { generate } from "@/lib/sudoku/generator";
import { isLevel } from "@/lib/sudoku/levels";
import { BadRequest, solutionFor } from "@/lib/sudoku/service";
import { setReady } from "@/lib/supabase/api";

/** «Готов» и «Реванш». Поле готовим заранее: база возьмёт его, если готовы оба. */
export const POST = jsonRoute(async (input) => {
  const { id, ready, level } = (input ?? {}) as Record<string, unknown>;
  if (!isRoomId(id) || typeof ready !== "boolean" || !isLevel(level)) {
    throw new BadRequest("Bad request");
  }
  const { user } = await requireSession();
  const puzzle = generate(level);
  const solution = solutionFor(puzzle).join("");
  return { room: await setReady(id, user.id, ready, level, puzzle, solution) };
});
