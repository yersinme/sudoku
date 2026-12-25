import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isRoomId } from "@/lib/rooms/input";
import { BadRequest } from "@/lib/sudoku/service";
import { battleMove } from "@/lib/supabase/api";

const isInt = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

/** Ход в батле. Верность, ошибки и победу определяет база. */
export const POST = jsonRoute(async (input) => {
  const { id, battle, cell, value } = (input ?? {}) as Record<string, unknown>;
  if (!isRoomId(id) || !isRoomId(battle) || !isInt(cell, 0, 80) || !isInt(value, 1, 9)) {
    throw new BadRequest("Bad move");
  }
  const { user } = await requireSession();
  return battleMove(id, user.id, battle, cell, value);
});
