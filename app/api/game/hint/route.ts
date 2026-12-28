import { jsonRoute } from "@/lib/api";
import { takeHint } from "@/lib/solo";
import { getHint } from "@/lib/sudoku/service";

export const POST = jsonRoute(async (input) => {
  const hint = getHint(input);
  // Сначала записываем подсказку, потом показываем цифру.
  return (await takeHint(input)) ? hint : { limit: true };
});
