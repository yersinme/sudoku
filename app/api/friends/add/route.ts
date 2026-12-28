import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isPublicId } from "@/lib/friends/logic";
import { BadRequest } from "@/lib/sudoku/service";
import { addFriend, friendsPulse } from "@/lib/supabase/api";

/** Отправляет заявку или принимает встречную. */
export const POST = jsonRoute(async (input) => {
  const publicId = (input as { publicId?: unknown } | null)?.publicId;
  if (!isPublicId(publicId)) throw new BadRequest("Bad player");
  const { user } = await requireSession();
  const result = await addFriend(user.id, publicId);
  return { result, state: await friendsPulse(user.id) };
});
