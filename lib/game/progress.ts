import { LEVELS, type Level } from "../sudoku/levels.ts";

/** Очки за решённое поле. */
export const POINTS: Record<Level, number> = { easy: 10, medium: 20, hard: 40, expert: 80 };

const RANKS = [
  { name: "Новичок", from: 0 },
  { name: "Ученик", from: 50 },
  { name: "Знаток", from: 150 },
  { name: "Мастер", from: 400 },
  { name: "Гроссмейстер", from: 1000 },
];

export function progressFrom(solved: Record<Level, number>) {
  const points = LEVELS.reduce((sum, level) => sum + solved[level] * POINTS[level], 0);
  const index = RANKS.findLastIndex((rank) => points >= rank.from);
  const rank = RANKS[index];
  const next = RANKS[index + 1] ?? null;
  return {
    points,
    number: index + 1,
    rank: rank.name,
    next: next && { name: next.name, left: next.from - points },
    /** Доля пути до следующего ранга, от 0 до 1. */
    fill: next ? (points - rank.from) / (next.from - rank.from) : 1,
  };
}
