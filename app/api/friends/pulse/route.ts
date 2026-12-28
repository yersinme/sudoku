import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { friendsPulse } from "@/lib/supabase/api";

/** Отмечает игрока в сети и отдаёт друзей, заявки и приглашения. */
export const POST = jsonRoute(async () => {
  const { user } = await requireSession();
  return friendsPulse(user.id);
});
