import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { isPublicId } from "@/lib/friends/logic";
import { BadRequest } from "@/lib/sudoku/service";
import { inviteFriend } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const publicId = (input as { publicId?: unknown } | null)?.publicId;
  if (!isPublicId(publicId)) throw new BadRequest("Bad player");
  const { user } = await requireSession();
  return { result: await inviteFriend(user.id, publicId) };
});
