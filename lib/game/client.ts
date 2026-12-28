import type { Level } from "@/lib/sudoku/levels";
import type { Game } from "./state";
import type { LevelRecord } from "./storage";

export async function post<T>(path: string, body: unknown): Promise<T> {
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
  post<{ puzzle: string; id: string | null; ticket?: string }>("/api/game/new", { level });

export type CheckReply = {
  wrong: number[];
  solved: boolean;
  /** Есть, только если партия засчитана в аккаунт. */
  result?: (LevelRecord & { isRecord: boolean }) | null;
};

export const fetchCheck = ({ id, ticket, puzzle, values, elapsed }: Game) =>
  post<CheckReply>("/api/game/check", {
    gameId: id,
    ticket,
    puzzle,
    board: values,
    elapsed,
  });

export const fetchHint = ({ id, ticket, puzzle, values }: Game, cell: number) =>
  post<{ cell: number; value: number } | { limit: true }>("/api/game/hint", {
    gameId: id,
    ticket,
    puzzle,
    board: values,
    cell,
  });
