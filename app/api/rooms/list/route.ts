import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { listRooms } from "@/lib/supabase/api";

export const POST = jsonRoute(async () => {
  const { user } = await requireSession();
  return { rooms: await listRooms(user.id) };
});
