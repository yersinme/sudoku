const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Цифра с основной или дополнительной клавиатуры. */
export function digitFromCode(code: string): number | null {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return match ? Number(match[1]) : null;
}

/** Куда ведёт стрелка. С края поля переходит на другую сторону. */
export function cellFromArrow(code: string, cell: number): number | null {
  const step = ARROWS[code];
  if (!step) return null;
  const row = (Math.floor(cell / 9) + step[0] + 9) % 9;
  const col = ((cell % 9) + step[1] + 9) % 9;
  return row * 9 + col;
}
