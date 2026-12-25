import { SIZE } from "./geometry.ts";
import type { Level } from "./levels.ts";
import { rate, solve } from "./solver.ts";

function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const allCells = Array.from({ length: SIZE }, (_, i) => i);

function fullGrid(): number[] {
  // Случайная первая строка и случайный порядок перебора дают случайное поле.
  const grid = Array<number>(SIZE).fill(0);
  shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]).forEach((d, i) => (grid[i] = d));
  return solve(grid, 1, shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])).solution!;
}

/** Убирает цифры по одной, пока поле остаётся подходящим. */
function dig(full: number[], minClues: number, ok: (grid: number[]) => boolean) {
  const grid = [...full];
  let clues = SIZE;
  for (const cell of shuffled(allCells)) {
    if (clues <= minClues) break;
    const value = grid[cell];
    grid[cell] = 0;
    if (ok(grid)) clues--;
    else grid[cell] = value;
  }
  return { grid, clues };
}

// Если поле решается одиночными цифрами, решение гарантированно одно.
const bySingles = (grid: number[]) => rate(grid, 1) === 1;
const isUnique = (grid: number[]) => solve(grid).count === 1;

const MAX_ATTEMPTS = 400;

export function generate(level: Level): string {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const full = fullGrid();
    if (level === "easy" || level === "medium") {
      const target = level === "easy" ? 41 : 31;
      const { grid, clues } = dig(full, target, bySingles);
      if (clues === target) return grid.join("");
    } else {
      const { grid } = dig(full, 17, isUnique);
      if (rate(grid) === (level === "hard" ? 2 : 3)) return grid.join("");
    }
  }
  throw new Error(`Could not generate a ${level} puzzle`);
}
