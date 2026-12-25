import assert from "node:assert/strict";
import { test } from "node:test";
import { generate } from "../lib/sudoku/generator.ts";
import { UNITS } from "../lib/sudoku/geometry.ts";
import { LEVELS } from "../lib/sudoku/levels.ts";
import { BadRequest, checkBoard, getHint } from "../lib/sudoku/service.ts";
import { rate, solve } from "../lib/sudoku/solver.ts";

const PUZZLE =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const SOLUTION =
  "534678912672195348198342567859761423426853791713924856961537284287419635345286179";
const put = (s: string, i: number, v: string) => s.slice(0, i) + v + s.slice(i + 1);

test("решает известное поле", () => {
  const result = solve([...PUZZLE].map(Number));
  assert.equal(result.count, 1);
  assert.equal(result.solution!.join(""), SOLUTION);
});

for (const level of LEVELS) {
  test(`уровень ${level}: одно решение и нужная сложность`, () => {
    let slowest = 0;
    for (let i = 0; i < 25; i++) {
      const start = performance.now();
      const puzzle = generate(level);
      slowest = Math.max(slowest, performance.now() - start);
      const grid = [...puzzle].map(Number);
      const { count, solution } = solve(grid);
      assert.equal(count, 1);
      for (const unit of UNITS) {
        assert.equal(new Set(unit.map((c) => solution![c])).size, 9);
      }
      assert.equal(rate(grid), { easy: 1, medium: 1, hard: 2, expert: 3 }[level]);
    }
    console.log(`${level}: самая долгая генерация ${Math.round(slowest)} мс`);
    assert.ok(slowest < 5000);
  });
}

test("проверка находит ошибки и победу, но не отдаёт решение", () => {
  const board = put(put(PUZZLE, 2, "4"), 3, "2");
  assert.deepEqual(checkBoard({ puzzle: PUZZLE, board }), { wrong: [3], solved: false });
  assert.deepEqual(checkBoard({ puzzle: PUZZLE, board: SOLUTION }), { wrong: [], solved: true });
});

test("подсказка: выбранная клетка или самая простая", () => {
  assert.deepEqual(getHint({ puzzle: PUZZLE, board: PUZZLE, cell: 2 }), { cell: 2, value: 4 });
  const { cell, value } = getHint({ puzzle: PUZZLE, board: PUZZLE, cell: 0 });
  assert.equal(PUZZLE[cell], "0");
  assert.equal(String(value), SOLUTION[cell]);
});

test("плохие запросы отклоняются", () => {
  const empty = "0".repeat(81);
  for (const input of [
    null,
    {},
    { puzzle: "abc", board: "abc" },
    { puzzle: empty, board: empty },
    { puzzle: PUZZLE, board: put(PUZZLE, 0, "9") },
    { puzzle: put(PUZZLE, 2, "5"), board: put(PUZZLE, 2, "5") },
  ]) {
    assert.throws(() => checkBoard(input), BadRequest);
  }
  assert.throws(() => getHint({ puzzle: PUZZLE, board: SOLUTION }), BadRequest);
});
