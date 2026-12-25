import { jsonRoute } from "@/lib/api";
import { checkBoard } from "@/lib/sudoku/service";

export const POST = jsonRoute(checkBoard);
