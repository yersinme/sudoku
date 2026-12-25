import { clearSession, getSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { BadRequest } from "@/lib/sudoku/service";
import { signOut } from "@/lib/supabase/api";

export const POST = jsonRoute(async () => {
  const session = await getSession();
  // Гость после выхода не смог бы вернуться в свой аккаунт.
  if (session?.user.is_anonymous) throw new BadRequest("Guests cannot sign out");
  if (session) await signOut(session.token).catch(console.error);
  await clearSession();
  return { ok: true };
});
