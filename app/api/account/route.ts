import { getOrCreateSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { getAccount, isConfigured } from "@/lib/supabase/api";

/** Аккаунт текущего игрока. При первом входе создаёт гостевой. */
export const POST = jsonRoute(async () => {
  if (!isConfigured()) return { enabled: false };
  const { user } = await getOrCreateSession();
  const account = await getAccount(user.id);
  return { enabled: true, ...account, saved: !user.is_anonymous };
});
