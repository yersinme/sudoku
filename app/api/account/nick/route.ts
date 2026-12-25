import { cleanNick } from "@/lib/account/nick";
import { getSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { BadRequest } from "@/lib/sudoku/service";
import { setNick } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const nick = cleanNick((input as { nick?: unknown } | null)?.nick);
  if (!nick) throw new BadRequest("Bad nick");
  const session = await getSession();
  if (!session) throw new BadRequest("No account");
  return { nick: await setNick(session.user.id, nick) };
});
