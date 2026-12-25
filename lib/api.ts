import { BadRequest } from "@/lib/sudoku/service";
import { SupabaseError } from "@/lib/supabase/api";

/** Общая обёртка: читает JSON, отдаёт ответ и не показывает наружу внутренние ошибки. */
export function jsonRoute(handler: (input: unknown) => unknown) {
  return async (request: Request) => {
    const reply = (body: unknown, status = 200) =>
      Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return reply({ error: "Bad JSON" }, 400);
    }
    try {
      return reply(await handler(input));
    } catch (error) {
      if (error instanceof BadRequest) return reply({ error: error.message }, 400);
      console.error(error);
      if (error instanceof SupabaseError) return reply({ error: "Account unavailable" }, 503);
      return reply({ error: "Server error" }, 500);
    }
  };
}
