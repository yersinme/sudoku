import assert from "node:assert/strict";
import { test } from "node:test";
import { createGame, formatTime, hintsLeft, reduce, type Action, type Game } from "../lib/game/state.ts";

const PUZZLE =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const run = (game: Game, ...actions: Action[]) => actions.reduce(reduce, game);
const start = () => createGame("easy", PUZZLE);

test("исходные цифры менять нельзя", () => {
  const game = start();
  assert.equal(run(game, { type: "place", cell: 0, value: 1 }), game);
  assert.equal(run(game, { type: "erase", cell: 0 }), game);
});

test("ход убирает заметки у соседей, отмена всё возвращает", () => {
  const noted = run(
    start(),
    { type: "note", cell: 2, value: 4 },
    { type: "note", cell: 3, value: 4 },
  );
  const placed = run(noted, { type: "place", cell: 2, value: 4 });
  assert.equal(placed.values[2], "4");
  assert.equal(placed.notes[3], 0);
  const undone = run(placed, { type: "undo" });
  assert.equal(undone.values, noted.values);
  assert.deepEqual(undone.notes, noted.notes);
});

test("повторное нажатие той же цифры стирает её", () => {
  const move: Action = { type: "place", cell: 2, value: 4 };
  assert.equal(run(start(), move, move).values[2], "0");
});

test("ошибка считается, даже если ответ опоздал", () => {
  const first = run(start(), { type: "place", cell: 2, value: 1 });
  const second = run(first, { type: "place", cell: 3, value: 6 });
  const late = run(second, {
    type: "checked", board: first.values, move: 2, wrong: [2], solved: false,
  });
  assert.equal(late.mistakes, 1);
  assert.deepEqual(late.wrong, []);
  const fresh = run(late, {
    type: "checked", board: late.values, move: 3, wrong: [2], solved: false,
  });
  assert.equal(fresh.mistakes, 1);
  assert.deepEqual(fresh.wrong, [2]);
});

test("отмена не стирает подсказку", () => {
  const game = run(
    start(),
    { type: "place", cell: 2, value: 1 },
    { type: "hint", cell: 2, value: 4 },
    { type: "undo" },
  );
  assert.equal(game.values[2], "4");
  assert.equal(game.hints, 1);
});

test("на паузе время и ходы стоят", () => {
  const paused = run(start(), { type: "tick", ms: 1000 }, { type: "pause" });
  assert.equal(run(paused, { type: "tick", ms: 1000 }).elapsed, 1000);
  assert.equal(run(paused, { type: "place", cell: 2, value: 4 }), paused);
  assert.equal(run(paused, { type: "resume" }).status, "playing");
});

test("формат времени", () => {
  assert.equal(formatTime(65_000), "01:05");
  assert.equal(formatTime(3_725_000), "1:02:05");
});

test("на партию три подсказки", () => {
  const hint = (cell: number, value: number): Action => ({ type: "hint", cell, value });
  assert.equal(hintsLeft(start()), 3);
  const used = run(start(), hint(2, 4), hint(3, 6), hint(5, 8));
  assert.equal(hintsLeft(used), 0);
  assert.equal(hintsLeft({ ...used, hints: 9 }), 0);
  assert.equal(hintsLeft(run(start(), { type: "noHints" })), 0);
});

test("пятая ошибка заканчивает игру", () => {
  const miss = (game: Game) =>
    run(game, { type: "checked", board: game.values, move: 2, wrong: [2], solved: false });
  let game = start();
  for (let i = 0; i < 4; i++) game = miss(game);
  assert.deepEqual([game.mistakes, game.status], [4, "playing"]);
  // Проверка того же поля без нового хода ошибкой не считается.
  game = run(game, { type: "checked", board: game.values, move: null, wrong: [2], solved: false });
  assert.equal(game.status, "playing");
  // Ответ опоздал, игрок уже сделал другой ход: ошибка всё равно засчитана.
  const lost = run(game, { type: "checked", board: "old", move: 2, wrong: [2], solved: false });
  assert.deepEqual([lost.mistakes, lost.status], [5, "lost"]);
  assert.equal(run(lost, { type: "place", cell: 2, value: 4 }, { type: "resume" }), lost);
});
