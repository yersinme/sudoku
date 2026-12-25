import type { Level } from "@/lib/sudoku/levels";

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json() as Promise<T>;
}

export const fetchPuzzle = (level: Level) =>
  post<{ puzzle: string }>("/api/game/new", { level });

export const fetchCheck = (puzzle: string, board: string) =>
  post<{ wrong: number[]; solved: boolean }>("/api/game/check", { puzzle, board });

export const fetchHint = (puzzle: string, board: string, cell: number) =>
  post<{ cell: number; value: number }>("/api/game/hint", { puzzle, board, cell });
