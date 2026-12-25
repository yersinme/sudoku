"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadAccount } from "@/lib/account/client";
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
    // Сначала аккаунт, чтобы сервер записал партию за игроком.
    loadAccount()
      .then(() => fetchPuzzle(level))
      .then(
        ({ puzzle, id, ticket }) =>
          !cancelled && setGame(createGame(level, puzzle, id, ticket)),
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
            className="chunky chunky-gold mt-5 px-6 py-4 text-lg"
          >
            Попробовать снова
          </button>
          <Link href="/" className="mt-6 block font-bold underline underline-offset-4">
            На главную
          </Link>
        </>
      ) : (
        <p className="text-xl font-bold">Составляем поле…</p>
      )}
    </main>
  );
}
