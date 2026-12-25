import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { leaveRoom } from "@/lib/supabase/api";

export const POST = jsonRoute(async () => {
  const { user } = await requireSession();
  await leaveRoom(user.id);
  return { ok: true };
});
