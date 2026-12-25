import { boxOf, colOf, PEERS, rowOf, SIZE, UNITS } from "./geometry.ts";

const ALL = 0b111111111;

export function popcount(mask: number): number {
  let count = 0;
  for (let m = mask; m; m &= m - 1) count++;
  return count;
}

const digitOf = (bit: number) => 32 - Math.clz32(bit);

export type SolveResult = { count: number; solution: number[] | null };

/**
 * Считает решения, но не больше limit. Всегда берёт клетку с наименьшим числом вариантов.
 * maxSteps защищает сервер от специально подобранных тяжёлых полей.
 */
export function solve(
  grid: number[],
  limit = 2,
  order: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9],
  maxSteps = 200_000,
): SolveResult {
  const rows = Array<number>(9).fill(0);
  const cols = Array<number>(9).fill(0);
  const boxes = Array<number>(9).fill(0);
  const work = [...grid];

  for (let c = 0; c < SIZE; c++) {
    if (!work[c]) continue;
    const bit = 1 << (work[c] - 1);
    if ((rows[rowOf(c)] | cols[colOf(c)] | boxes[boxOf(c)]) & bit) {
      return { count: 0, solution: null };
    }
    rows[rowOf(c)] |= bit;
    cols[colOf(c)] |= bit;
    boxes[boxOf(c)] |= bit;
  }

  let count = 0;
  let steps = 0;
  let solution: number[] | null = null;

  const search = () => {
    if (++steps > maxSteps) throw new Error("Sudoku search is too long");
    let best = -1;
    let bestMask = 0;
    let bestSize = 10;
    for (let c = 0; c < SIZE; c++) {
      if (work[c]) continue;
      const mask = ALL & ~(rows[rowOf(c)] | cols[colOf(c)] | boxes[boxOf(c)]);
      const size = popcount(mask);
      if (size < bestSize) {
        best = c;
        bestMask = mask;
        bestSize = size;
        if (size <= 1) break;
      }
    }
    if (best === -1) {
      count++;
      solution ??= [...work];
      return;
    }
    const r = rowOf(best);
    const k = colOf(best);
    const b = boxOf(best);
    for (const digit of order) {
      const bit = 1 << (digit - 1);
      if (!(bestMask & bit)) continue;
      work[best] = digit;
      rows[r] |= bit;
      cols[k] |= bit;
      boxes[b] |= bit;
      search();
      work[best] = 0;
      rows[r] &= ~bit;
      cols[k] &= ~bit;
      boxes[b] &= ~bit;
      if (count >= limit) return;
    }
  };

  search();
  return { count, solution };
}

export function candidates(grid: number[]): number[] {
  return grid.map((value, c) => {
    if (value) return 0;
    let mask = ALL;
    for (const p of PEERS[c]) if (grid[p]) mask &= ~(1 << (grid[p] - 1));
    return mask;
  });
}

/**
 * Насколько сложная логика нужна:
 * 1: хватает одиночных цифр; 2: нужны пары и пересечения; 3: нужны ещё более сложные приёмы.
 */
export function rate(grid: number[], maxTier: 1 | 2 = 2): 1 | 2 | 3 {
  const work = [...grid];
  const cand = candidates(work);
  let left = work.filter((v) => !v).length;
  let tier: 1 | 2 = 1;

  const put = (c: number, bit: number) => {
    work[c] = digitOf(bit);
    cand[c] = 0;
    left--;
    for (const p of PEERS[c]) cand[p] &= ~bit;
  };

  const singles = () => {
    let changed = false;
    for (let c = 0; c < SIZE; c++) {
      if (!work[c] && popcount(cand[c]) === 1) {
        put(c, cand[c]);
        changed = true;
      }
    }
    for (const unit of UNITS) {
      for (let bit = 1; bit <= ALL; bit <<= 1) {
        const spots = unit.filter((c) => cand[c] & bit);
        if (spots.length === 1) {
          put(spots[0], bit);
          changed = true;
        }
      }
    }
    return changed;
  };

  const drop = (targets: number[], mask: number) => {
    let changed = false;
    for (const c of targets) {
      if (cand[c] & mask) {
        cand[c] &= ~mask;
        changed = true;
      }
    }
    return changed;
  };

  const advanced = () => {
    // Пересечения: все места цифры в группе лежат внутри другой группы.
    for (const unit of UNITS) {
      for (let bit = 1; bit <= ALL; bit <<= 1) {
        const spots = unit.filter((c) => cand[c] & bit);
        if (spots.length < 2 || spots.length > 3) continue;
        for (const other of UNITS) {
          if (other === unit || !spots.every((c) => other.includes(c))) continue;
          if (drop(other.filter((c) => !spots.includes(c)), bit)) return true;
        }
      }
    }
    for (const unit of UNITS) {
      // Открытые пары.
      for (const a of unit) {
        if (popcount(cand[a]) !== 2) continue;
        const twin = unit.find((b) => b > a && cand[b] === cand[a]);
        if (twin === undefined) continue;
        if (drop(unit.filter((c) => c !== a && c !== twin), cand[a])) return true;
      }
      // Скрытые пары.
      for (let x = 1; x <= ALL; x <<= 1) {
        for (let y = x << 1; y <= ALL; y <<= 1) {
          const xs = unit.filter((c) => cand[c] & x);
          const ys = unit.filter((c) => cand[c] & y);
          if (xs.length !== 2 || ys.length !== 2) continue;
          if (xs[0] !== ys[0] || xs[1] !== ys[1]) continue;
          if (drop(xs, ALL & ~(x | y))) return true;
        }
      }
    }
    return false;
  };

  while (left > 0) {
    if (singles()) continue;
    if (maxTier === 1 || !advanced()) return 3;
    tier = 2;
  }
  return tier;
}
