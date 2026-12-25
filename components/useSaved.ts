"use client";

import { useSyncExternalStore } from "react";
import { progressFrom } from "@/lib/game/progress";
import {
  loadGame,
  loadRecord,
  loadSound,
  storageSnapshot,
  subscribeToStorage,
  type LevelRecord,
} from "@/lib/game/storage";
import type { Game } from "@/lib/game/state";
import { LEVELS, type Level } from "@/lib/sudoku/levels";

/** Сохранения из браузера. На сервере их нет, поэтому сначала всё пустое. */
export function useSaved() {
  const ready = useSyncExternalStore(subscribeToStorage, storageSnapshot, () => null) !== null;
  const byLevel = <T,>(pick: (level: Level) => T) =>
    Object.fromEntries(LEVELS.map((l) => [l, pick(l)])) as Record<Level, T>;

  const games = byLevel<Game | null>((l) => (ready ? loadGame(l) : null));
  const records = byLevel<LevelRecord>((l) =>
    ready ? loadRecord(l) : { best: null, solved: 0 },
  );
  return {
    games,
    records,
    sound: ready ? loadSound() : true,
    progress: progressFrom(byLevel((l) => records[l].solved)),
  };
}
