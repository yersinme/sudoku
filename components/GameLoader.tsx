"use client";

import dynamic from "next/dynamic";
import type { Level } from "@/lib/sudoku/levels";

// Сохранённая игра лежит в браузере, поэтому игру рисуем только там.
const GameSession = dynamic(() => import("./GameSession").then((m) => m.GameSession), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-pencil">Загружаем игру…</p>,
});

export function GameLoader({ level }: { level: Level }) {
  return <GameSession key={level} level={level} />;
}
