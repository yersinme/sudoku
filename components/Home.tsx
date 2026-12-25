"use client";

import Link from "next/link";
import { useState } from "react";
import { formatTime } from "@/lib/game/state";
import { LEVEL_INFO, LEVELS, type Level } from "@/lib/sudoku/levels";
import { Icon } from "./Icon";
import { LiveTiles } from "./LiveTiles";
import { useSaved } from "./useSaved";

export function Home() {
  const { games, records, progress } = useSaved();
  const [picked, setPicked] = useState<Level | null>(null);
  // Пока уровень не выбран, предлагаем продолжить начатую игру.
  const level = picked ?? LEVELS.find((l) => games[l]) ?? "easy";
  const saved = games[level];
  const best = records[level].best;

  return (
    <div className="stage" data-level={level}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-5 pt-6 pb-32">
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-4xl font-black tracking-tight">Судоку</h1>
          <Link
            href="/profile"
            className="rounded-full bg-stage-deep px-4 py-2 text-sm font-bold hover:brightness-110"
          >
            {progress.rank}, {progress.points} очк.
          </Link>
        </header>

        <div className="my-auto py-2">
          <LiveTiles />
        </div>

        <div role="group" aria-label="Уровень" className="grid grid-cols-4 gap-1.5 rounded-3xl bg-stage-deep p-1.5">
          {LEVELS.map((l, i) => (
            <button
              key={l}
              type="button"
              aria-pressed={l === level}
              onClick={() => setPicked(l)}
              className={`flex flex-col items-center gap-1.5 rounded-[1.15rem] py-2.5 text-[0.8125rem] font-bold transition-colors sm:text-sm ${
                l === level ? "bg-white text-ink" : "hover:bg-white/10"
              }`}
            >
              <span aria-hidden className="flex gap-0.5">
                {LEVELS.map((_, n) => (
                  <span
                    key={n}
                    className={`size-2 rounded-[2px] bg-current ${n <= i ? "" : "opacity-25"}`}
                  />
                ))}
              </span>
              {LEVEL_INFO[l].name}
            </button>
          ))}
        </div>

        <div>
          <Link
            href={`/game/${level}`}
            className="chunky chunky-gold flex items-center justify-center gap-3 rounded-3xl py-5 text-2xl font-black"
          >
            <Icon name="play" className="size-7" />
            {saved ? "Продолжить" : "Играть"}
          </Link>
          <p className="mt-4 text-center">
            {saved
              ? `Вы остановились на ${formatTime(saved.elapsed)}`
              : best !== null
                ? `Ваш рекорд ${formatTime(best)}`
                : LEVEL_INFO[level].about}
          </p>
        </div>
      </main>
    </div>
  );
}
