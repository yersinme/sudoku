import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isRoomId } from "@/lib/rooms/input";
import { BadRequest } from "@/lib/sudoku/service";
import { declineInvite } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const room = (input as { room?: unknown } | null)?.room;
  if (!isRoomId(room)) throw new BadRequest("Bad room");
  const { user } = await requireSession();
  await declineInvite(user.id, room);
  return { ok: true };
});
