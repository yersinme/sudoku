import { jsonRoute } from "@/lib/api";
import { getHint } from "@/lib/sudoku/service";

export const POST = jsonRoute(getHint);
