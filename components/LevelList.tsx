"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { formatTime } from "@/lib/game/state";
import { loadGame, loadRecord, storageSnapshot, subscribeToStorage } from "@/lib/game/storage";
import { LEVEL_INFO, LEVELS } from "@/lib/sudoku/levels";

export function LevelList() {
  // На сервере сохранений нет: они появляются сразу после загрузки страницы.
  const snapshot = useSyncExternalStore(subscribeToStorage, storageSnapshot, () => null);
  const ready = snapshot !== null;

  return (
    <ul className="mt-8 divide-y divide-line overflow-hidden rounded-lg border-2 border-ink bg-sheet">
      {LEVELS.map((level) => {
        const saved = ready ? loadGame(level) : null;
        const record = ready ? loadRecord(level) : null;
        return (
          <li key={level}>
            <Link
              href={`/game/${level}`}
              className="flex items-center justify-between gap-4 px-5 py-4 -outline-offset-2 hover:bg-peer"
            >
              <span>
                <span className="block text-xl font-semibold">{LEVEL_INFO[level].name}</span>
                <span className={saved ? "text-pen" : "text-pencil"}>
                  {saved ? `Продолжить, ${formatTime(saved.elapsed)}` : LEVEL_INFO[level].about}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-xl font-semibold tabular-nums">
                  {record?.best != null ? formatTime(record.best) : "--:--"}
                </span>
                <span className="text-sm text-pencil">
                  {record?.solved ? `Решено: ${record.solved}` : "Рекорда нет"}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
