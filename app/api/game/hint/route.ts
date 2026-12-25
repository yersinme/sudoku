import { getSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { requireSolo } from "@/lib/solo";
import { gameIdFrom, getHint } from "@/lib/sudoku/service";
import { countHint } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const hint = getHint(input);
  await requireSolo(input);
  const id = gameIdFrom(input);
  const session = id ? await getSession() : null;
  // Сначала записываем подсказку, потом показываем цифру.
  if (id && session) await countHint(id, session.user.id, (input as { puzzle: string }).puzzle);
  return hint;
});
