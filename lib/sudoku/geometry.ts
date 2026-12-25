// Поле хранится строкой из 81 цифры: слева направо, сверху вниз, 0 означает пустую клетку.
export const SIZE = 81;

export const rowOf = (cell: number) => Math.floor(cell / 9);
export const colOf = (cell: number) => cell % 9;
export const boxOf = (cell: number) =>
  Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);

const cells = Array.from({ length: SIZE }, (_, i) => i);
const nine = Array.from({ length: 9 }, (_, i) => i);

/** 27 групп по 9 клеток: строки, столбцы, квадраты. */
export const UNITS: number[][] = [
  ...nine.map((n) => cells.filter((c) => rowOf(c) === n)),
  ...nine.map((n) => cells.filter((c) => colOf(c) === n)),
  ...nine.map((n) => cells.filter((c) => boxOf(c) === n)),
];

/** Для каждой клетки 20 соседей, где не может быть той же цифры. */
export const PEERS: number[][] = cells.map((a) =>
  cells.filter(
    (b) =>
      b !== a &&
      (rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b)),
  ),
);

/** Клетки строк, столбцов и квадратов, которые ход в эту клетку закрыл без ошибок. */
export function completedCells(board: string, cell: number, wrong: number[]): number[] {
  const done = UNITS.filter(
    (unit) => unit.includes(cell) && unit.every((c) => board[c] !== "0" && !wrong.includes(c)),
  );
  return [...new Set(done.flat())];
}
