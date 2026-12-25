import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isRoomId } from "@/lib/rooms/input";
import { BadRequest } from "@/lib/sudoku/service";
import { roomState } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const id = (input as { id?: unknown } | null)?.id;
  if (!isRoomId(id)) throw new BadRequest("Bad room");
  const { user } = await requireSession();
  return { room: await roomState(id, user.id) };
});
