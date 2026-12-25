import { LEVELS, type Level } from "@/lib/sudoku/levels";
import type { Game } from "./state";

// Незаконченные партии живут только в браузере. Рекорды лежат в Supabase, здесь их копия.
const gameKey = (level: Level) => `sudoku:game:${level}`;
const recordKey = (level: Level) => `sudoku:record:${level}`;
const OWNER_KEY = "sudoku:owner";
const SOUND_KEY = "sudoku:sound";
const CHANGED = "sudoku:changed";

export type LevelRecord = { best: number | null; solved: number };

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Хранилище недоступно или заполнено: играть можно и без сохранения.
  }
}

export function loadGame(level: Level): Game | null {
  const game = read(gameKey(level)) as Game | null;
  if (game?.version !== 1 || game.level !== level || game.status === "solved") return null;
  return { ...game, lastMove: null };
}

export const saveGame = (game: Game) => write(gameKey(game.level), game);

export function loadRecord(level: Level): LevelRecord {
  const record = read(recordKey(level)) as Partial<LevelRecord> | null;
  return { best: record?.best ?? null, solved: record?.solved ?? 0 };
}

export function saveRecord(level: Level, record: LevelRecord) {
  write(recordKey(level), { best: record.best, solved: record.solved });
  window.dispatchEvent(new Event(CHANGED));
}

/** Сменился аккаунт: партии прежнего игрока новому не засчитались бы. */
export function adoptOwner(publicId: string) {
  const owner = read(OWNER_KEY);
  if (owner === publicId) return;
  if (owner !== null) {
    for (const level of LEVELS) localStorage.removeItem(gameKey(level));
  }
  write(OWNER_KEY, publicId);
}

/** Засчитывает игру без аккаунта. Возвращает true, если это новый рекорд. */
export function addResult(game: Game): boolean {
  const { best, solved } = loadRecord(game.level);
  const isRecord = game.hints === 0 && (best === null || game.elapsed < best);
  saveRecord(game.level, { best: isRecord ? game.elapsed : best, solved: solved + 1 });
  return isRecord;
}

export const loadSound = () => read(SOUND_KEY) !== false;

export function saveSound(on: boolean) {
  write(SOUND_KEY, on);
  window.dispatchEvent(new Event(CHANGED));
}

/** Для useSyncExternalStore: строка меняется, когда меняются сохранения. */
export function storageSnapshot(): string {
  try {
    return [SOUND_KEY, ...LEVELS.flatMap((l) => [gameKey(l), recordKey(l)])]
      .map((key) => localStorage.getItem(key))
      .join("|");
  } catch {
    return "unavailable";
  }
}

export function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}
