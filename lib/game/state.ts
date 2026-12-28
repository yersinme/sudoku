import { PEERS, SIZE } from "../sudoku/geometry.ts";
import { HINT_LIMIT, MISTAKE_LIMIT, type Level } from "../sudoku/levels.ts";

type Change = { cell: number; value: string; notes: number };

export type Game = {
  version: 1;
  /** Номер партии в базе. null, если играли без аккаунта. */
  id?: string | null;
  /** Метка одиночного поля, без неё сервер не проверяет ходы. */
  ticket?: string;
  level: Level;
  puzzle: string;
  /** Текущее поле вместе с исходными цифрами. */
  values: string;
  /** Заметки: по 9 бит на клетку. */
  notes: number[];
  hinted: number[];
  wrong: number[];
  history: Change[][];
  mistakes: number;
  hints: number;
  elapsed: number;
  status: "playing" | "paused" | "solved" | "lost";
  /** Клетка последнего хода: по ней сервер засчитывает ошибку. */
  lastMove: number | null;
  /** null, пока результат не записан в рекорды. */
  isRecord: boolean | null;
  /** Начислены ли очки. */
  counted?: boolean;
};

export type Action =
  | { type: "place"; cell: number; value: number }
  | { type: "note"; cell: number; value: number }
  | { type: "erase"; cell: number }
  | { type: "undo" }
  | { type: "hint"; cell: number; value: number }
  | { type: "noHints" }
  | { type: "checked"; board: string; move: number | null; wrong: number[]; solved: boolean }
  | { type: "tick"; ms: number }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "recorded"; isRecord: boolean; counted: boolean };

export function createGame(
  level: Level,
  puzzle: string,
  id: string | null = null,
  ticket?: string,
): Game {
  return {
    version: 1,
    id,
    ticket,
    level,
    puzzle,
    values: puzzle,
    notes: Array<number>(SIZE).fill(0),
    hinted: [],
    wrong: [],
    history: [],
    mistakes: 0,
    hints: 0,
    elapsed: 0,
    status: "playing",
    lastMove: null,
    isRecord: null,
  };
}

export const hintsLeft = (game: Game) => Math.max(0, HINT_LIMIT - game.hints);

export const isOver = (game: Game) => game.status === "solved" || game.status === "lost";

export const isLocked = (game: Game, cell: number) =>
  game.puzzle[cell] !== "0" || game.hinted.includes(cell);

const setAt = (text: string, i: number, char: string) =>
  text.slice(0, i) + char + text.slice(i + 1);

function write(game: Game, cell: number, value: number, keepHistory: boolean): Game {
  const notes = [...game.notes];
  const changes: Change[] = [{ cell, value: game.values[cell], notes: notes[cell] }];
  notes[cell] = 0;
  if (value) {
    const bit = 1 << (value - 1);
    for (const p of PEERS[cell]) {
      if (!(notes[p] & bit)) continue;
      changes.push({ cell: p, value: game.values[p], notes: notes[p] });
      notes[p] &= ~bit;
    }
  }
  return {
    ...game,
    values: setAt(game.values, cell, String(value)),
    notes,
    wrong: game.wrong.filter((c) => c !== cell),
    history: keepHistory ? [...game.history, changes] : game.history,
    lastMove: value ? cell : null,
  };
}

export function reduce(game: Game, action: Action): Game {
  if (action.type === "recorded") {
    return { ...game, isRecord: action.isRecord, counted: action.counted };
  }
  if (action.type === "checked") {
    if (isOver(game)) return game;
    const isMistake = action.move !== null && action.wrong.includes(action.move);
    const mistakes = game.mistakes + (isMistake ? 1 : 0);
    const lost = isMistake && mistakes >= MISTAKE_LIMIT;
    const next: Game = isMistake
      ? { ...game, mistakes, status: lost ? "lost" : game.status }
      : game;
    // Пока шёл ответ, игрок сделал новый ход: отметки придут со следующей проверкой.
    if (action.board !== game.values) return next;
    return {
      ...next,
      wrong: action.wrong,
      status: action.solved ? "solved" : next.status,
    };
  }
  if (action.type === "resume") {
    return game.status === "paused" ? { ...game, status: "playing" } : game;
  }
  if (game.status !== "playing") return game;

  switch (action.type) {
    case "pause":
      return { ...game, status: "paused" };
    case "tick":
      return { ...game, elapsed: game.elapsed + action.ms };
    case "place": {
      if (isLocked(game, action.cell)) return game;
      const same = game.values[action.cell] === String(action.value);
      return write(game, action.cell, same ? 0 : action.value, true);
    }
    case "erase":
      if (isLocked(game, action.cell)) return game;
      if (game.values[action.cell] === "0" && !game.notes[action.cell]) return game;
      return write(game, action.cell, 0, true);
    case "note": {
      const { cell, value } = action;
      if (isLocked(game, cell) || game.values[cell] !== "0") return game;
      const notes = [...game.notes];
      const before = { cell, value: "0", notes: notes[cell] };
      notes[cell] ^= 1 << (value - 1);
      return { ...game, notes, history: [...game.history, [before]] };
    }
    case "hint": {
      if (isLocked(game, action.cell)) return game;
      const next = write(game, action.cell, action.value, false);
      return {
        ...next,
        hinted: [...game.hinted, action.cell],
        hints: game.hints + 1,
        lastMove: null,
      };
    }
    case "noHints":
      // Сервер насчитал больше, чем этот экран: верим серверу.
      return { ...game, hints: Math.max(game.hints, HINT_LIMIT) };
    case "undo": {
      const changes = game.history.at(-1);
      if (!changes) return game;
      let values = game.values;
      const notes = [...game.notes];
      const touched: number[] = [];
      for (const change of changes) {
        // Открытую подсказкой клетку отмена не трогает.
        if (game.hinted.includes(change.cell)) continue;
        values = setAt(values, change.cell, change.value);
        notes[change.cell] = change.notes;
        touched.push(change.cell);
      }
      return {
        ...game,
        values,
        notes,
        wrong: game.wrong.filter((c) => !touched.includes(c)),
        history: game.history.slice(0, -1),
        lastMove: null,
      };
    }
  }
}

export function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}
