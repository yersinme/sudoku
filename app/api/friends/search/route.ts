import { requireSession } from "@/lib/account/session";
import { jsonRoute } from "@/lib/api";
import { cleanQuery } from "@/lib/friends/logic";
import { BadRequest } from "@/lib/sudoku/service";
import { searchPlayers } from "@/lib/supabase/api";

export const POST = jsonRoute(async (input) => {
  const query = cleanQuery((input as { query?: unknown } | null)?.query);
  if (!query) throw new BadRequest("Bad query");
  const { user } = await requireSession();
  return { players: await searchPlayers(user.id, query) };
});
