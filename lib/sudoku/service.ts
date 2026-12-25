// Серверная логика. Не импортировать из компонентов: решение не должно попадать в браузер.
import { SIZE } from "./geometry.ts";
import { candidates, popcount, solve } from "./solver.ts";

export class BadRequest extends Error {}

const cache = new Map<string, number[]>();
const CACHE_LIMIT = 500;

const isGrid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9]{81}$/.test(value);

/** Сервер сам решает поле по исходным цифрам, поэтому хранить решение не нужно. */
export function solutionFor(puzzle: string): number[] {
  const known = cache.get(puzzle);
  if (known) return known;

  const grid = [...puzzle].map(Number);
  if (grid.filter(Boolean).length < 17) throw new BadRequest("Bad puzzle");
  let result;
  try {
    result = solve(grid);
  } catch {
    throw new BadRequest("Bad puzzle");
  }
  if (result.count !== 1 || !result.solution) throw new BadRequest("Bad puzzle");

  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  cache.set(puzzle, result.solution);
  return result.solution;
}

function parse(input: unknown) {
  const { puzzle, board } = (input ?? {}) as Record<string, unknown>;
  if (!isGrid(puzzle) || !isGrid(board)) throw new BadRequest("Bad board");
  for (let c = 0; c < SIZE; c++) {
    if (puzzle[c] !== "0" && puzzle[c] !== board[c]) {
      throw new BadRequest("Given digits were changed");
    }
  }
  return { solution: solutionFor(puzzle), board: [...board].map(Number) };
}

export type CheckResult = { wrong: number[]; solved: boolean };

export function checkBoard(input: unknown): CheckResult {
  const { solution, board } = parse(input);
  const wrong: number[] = [];
  board.forEach((value, c) => {
    if (value && value !== solution[c]) wrong.push(c);
  });
  return { wrong, solved: wrong.length === 0 && board.every(Boolean) };
}

export type HintResult = { cell: number; value: number };

export function getHint(input: unknown): HintResult {
  const { solution, board } = parse(input);
  const wanted = (input as Record<string, unknown>).cell;
  const open = board.flatMap((value, c) => (value === solution[c] ? [] : [c]));
  if (open.length === 0) throw new BadRequest("Nothing to hint");

  let cell = open.find((c) => c === wanted);
  if (cell === undefined) {
    // Клетка не выбрана: открываем ту, где меньше всего вариантов.
    const clean = board.map((value, c) => (value === solution[c] ? value : 0));
    const cand = candidates(clean);
    cell = open.reduce((a, b) => (popcount(cand[b]) < popcount(cand[a]) ? b : a));
  }
  return { cell, value: solution[cell] };
}

/** Номер партии из запроса. У партий без аккаунта его нет. */
export function gameIdFrom(input: unknown): string | null {
  const id = (input as { gameId?: unknown } | null)?.gameId;
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}
