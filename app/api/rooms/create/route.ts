import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { cleanRoomName } from "@/lib/rooms/input";
import { isLevel } from "@/lib/sudoku/levels";
import { BadRequest } from "@/lib/sudoku/service";
import { createRoom } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const { name, level, isPrivate } = (input ?? {}) as Record<string, unknown>;
  const cleaned = cleanRoomName(name);
  if (!cleaned || !isLevel(level) || typeof isPrivate !== "boolean") {
    throw new BadRequest("Bad room");
  }
  const { user } = await requireSession();
  return { id: await createRoom(user.id, cleaned, level, isPrivate) };
});
