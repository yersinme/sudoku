import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { cleanCode, isRoomId } from "@/lib/rooms/input";
import { BadRequest } from "@/lib/sudoku/service";
import { joinRoom } from "@/lib/supabase/api";

/** Код сверяет база. Наружу уходит только итог. */
export const POST = jsonRoute(async (input) => {
  const { id, code } = (input ?? {}) as Record<string, unknown>;
  if (!isRoomId(id)) throw new BadRequest("Bad room");
  const { user } = await requireSession();
  return { result: await joinRoom(id, user.id, cleanCode(code)) };
});
