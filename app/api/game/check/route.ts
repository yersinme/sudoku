import { getSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { requireSolo } from "@/lib/solo";
import { checkBoard, gameIdFrom } from "@/lib/sudoku/service";
import { finishGame } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const checked = checkBoard(input);
  await requireSolo(input);
  const id = gameIdFrom(input);
  if (!checked.solved || !id) return checked;

  // Поле решено: засчитываем. Если база не ответит, игрок увидит «Проверить снова».
  const { puzzle, elapsed } = input as { puzzle: string; elapsed?: unknown };
  const session = await getSession();
  const ms = Number.isFinite(elapsed) ? Math.max(0, Math.round(elapsed as number)) : 0;
  if (!session || ms === 0) return checked;
  return { ...checked, result: await finishGame(id, session.user.id, puzzle, ms) };
});
