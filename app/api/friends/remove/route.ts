import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isPublicId } from "@/lib/friends/logic";
import { BadRequest } from "@/lib/sudoku/service";
import { friendsPulse, removeFriend } from "@/lib/supabase/api";

/** Отклоняет или отменяет заявку, убирает из друзей. */
export const POST = jsonRoute(async (input) => {
  const publicId = (input as { publicId?: unknown } | null)?.publicId;
  if (!isPublicId(publicId)) throw new BadRequest("Bad player");
  const { user } = await requireSession();
  await removeFriend(user.id, publicId);
  return { state: await friendsPulse(user.id) };
});
