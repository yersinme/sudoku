import { BadRequest } from "@/lib/sudoku/service";

/** Общая обёртка: читает JSON, отдаёт ответ и не показывает наружу внутренние ошибки. */
export function jsonRoute(handler: (input: unknown) => unknown) {
  return async (request: Request) => {
    const headers = { "Cache-Control": "no-store" };
    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return Response.json({ error: "Bad JSON" }, { status: 400, headers });
    }
    try {
      return Response.json(handler(input), { headers });
    } catch (error) {
      if (error instanceof BadRequest) {
        return Response.json({ error: error.message }, { status: 400, headers });
      }
      console.error(error);
      return Response.json({ error: "Server error" }, { status: 500, headers });
    }
  };
}
