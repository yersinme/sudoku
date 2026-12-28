import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isRoomId } from "@/lib/rooms/input";
import { BadRequest } from "@/lib/sudoku/service";
import { acceptInvite } from "@/lib/supabase/api";

/** Приглашение проверяет база, код комнаты в браузер не уходит. */
export const POST = jsonRoute(async (input) => {
  const room = (input as { room?: unknown } | null)?.room;
  if (!isRoomId(room)) throw new BadRequest("Bad room");
  const { user } = await requireSession();
  return { result: await acceptInvite(user.id, room) };
});
