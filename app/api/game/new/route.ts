import { jsonRoute } from "@/lib/api";
import { generate } from "@/lib/sudoku/generator";
import { isLevel } from "@/lib/sudoku/levels";
import { BadRequest } from "@/lib/sudoku/service";

export const POST = jsonRoute((input) => {
  const level = (input as { level?: unknown } | null)?.level;
  if (!isLevel(level)) throw new BadRequest("Unknown level");
  return { puzzle: generate(level) };
});
