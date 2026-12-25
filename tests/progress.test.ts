import assert from "node:assert/strict";
import { test } from "node:test";
import { progressFrom } from "../lib/game/progress.ts";

const none = { easy: 0, medium: 0, hard: 0, expert: 0 };

test("ранг растёт вместе с очками", () => {
  assert.deepEqual(progressFrom(none), {
    points: 0, number: 1, rank: "Новичок", next: { name: "Ученик", left: 50 }, fill: 0,
  });
  const second = progressFrom({ ...none, easy: 3, medium: 1, hard: 1 });
  assert.equal(second.points, 90);
  assert.equal(second.rank, "Ученик");
  assert.equal(second.fill, 0.4);
  const top = progressFrom({ ...none, expert: 100 });
  assert.deepEqual([top.rank, top.next, top.fill], ["Гроссмейстер", null, 1]);
});
