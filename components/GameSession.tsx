"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchPuzzle } from "@/lib/game/client";
import { createGame, type Game } from "@/lib/game/state";
import { loadGame } from "@/lib/game/storage";
import type { Level } from "@/lib/sudoku/levels";
import { GameScreen } from "./GameScreen";

/** Берёт сохранённую игру, а если её нет, просит у сервера новое поле. */
export function GameSession({ level }: { level: Level }) {
  const [game, setGame] = useState<Game | null>(() => loadGame(level));
  const [failed, setFailed] = useState(false);
  const waiting = game === null && !failed;

  useEffect(() => {
    if (!waiting) return;
    let cancelled = false;
    fetchPuzzle(level).then(
      ({ puzzle }) => !cancelled && setGame(createGame(level, puzzle)),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [level, waiting]);

  if (game) {
    return <GameScreen key={game.puzzle} initial={game} onNewGame={() => setGame(null)} />;
  }
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      {failed ? (
        <>
          <p>Не удалось получить поле. Проверьте интернет.</p>
          <button
            type="button"
            onClick={() => setFailed(false)}
            className="mt-4 rounded-md bg-pen px-5 py-3 font-semibold text-on-pen"
          >
            Попробовать снова
          </button>
          <Link href="/" className="mt-4 block text-pen underline underline-offset-4">
            К выбору уровня
          </Link>
        </>
      ) : (
        <p className="text-pencil">Составляем поле…</p>
      )}
    </main>
  );
}
