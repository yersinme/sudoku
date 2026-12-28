"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { loadAccount } from "@/lib/account/client";
import { fetchCheck, fetchHint, type CheckReply } from "@/lib/game/client";
import { hintsLeft, reduce, type Game } from "@/lib/game/state";
import { playLine, playLose, playMistake, playWin } from "@/lib/game/sound";
import { addResult, saveGame, saveRecord } from "@/lib/game/storage";
import { completedCells } from "@/lib/sudoku/geometry";

/** Волна по закрытой строке, столбцу или квадрату. */
export type Wave = { id: number; from: number; cells: number[] };

/** Записывает победу: в аккаунт или, если он не подключён, в браузер. */
async function record(game: Game, result: CheckReply["result"]) {
  if (result) {
    saveRecord(game.level, result);
    return { isRecord: result.isRecord, counted: true };
  }
  const { status } = await loadAccount();
  if (status === "off") return { isRecord: addResult(game), counted: true };
  return { isRecord: false, counted: false };
}

export function useGame(initial: Game) {
  const [game, dispatch] = useReducer(reduce, initial);
  const [offline, setOffline] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);
  const [wave, setWave] = useState<Wave | null>(null);
  const lastSent = useRef(initial.puzzle);
  const recorded = useRef(false);
  const { status } = game;

  const check = useCallback(async (current: Game, move: number | null) => {
    const board = current.values;
    try {
      const { result: finished, ...result } = await fetchCheck(current);
      if (result.solved && !recorded.current) {
        recorded.current = true;
        dispatch({ type: "recorded", ...(await record(current, finished)) });
      }
      dispatch({ type: "checked", board, move, ...result });
      setOffline(false);
      if (result.solved) playWin();
      if (move === null) return;
      if (result.wrong.includes(move)) {
        playMistake();
        navigator.vibrate?.(120);
        return;
      }
      const cells = completedCells(board, move, result.wrong);
      if (cells.length === 0) return;
      setWave((last) => ({ id: (last?.id ?? 0) + 1, from: move, cells }));
      if (!result.solved) playLine();
    } catch {
      setOffline(true);
    }
  }, []);

  // Каждое изменение поля проверяет сервер.
  useEffect(() => {
    if (lastSent.current === game.values) return;
    lastSent.current = game.values;
    void check(game, game.lastMove);
  }, [game, check]);

  useEffect(() => {
    if (status !== "playing") return;
    let previous = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      dispatch({ type: "tick", ms: now - previous });
      previous = now;
    }, 1000);
    // Вкладку свернули: ставим паузу, чтобы время не шло зря.
    const onHide = () => {
      if (document.hidden) dispatch({ type: "pause" });
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [status]);

  useEffect(() => {
    if (status === "lost") playLose();
  }, [status]);

  useEffect(() => {
    saveGame(game);
  }, [game]);

  /** Возвращает открытую клетку, чтобы её можно было выделить. */
  const hint = async (cell: number) => {
    if (hintBusy || status !== "playing" || hintsLeft(game) === 0) return null;
    setHintBusy(true);
    try {
      const result = await fetchHint(game, cell);
      setOffline(false);
      if ("limit" in result) {
        dispatch({ type: "noHints" });
        return null;
      }
      dispatch({ type: "hint", ...result });
      return result.cell;
    } catch {
      setOffline(true);
      return null;
    } finally {
      setHintBusy(false);
    }
  };

  return { game, dispatch, wave, hint, hintBusy, offline, retry: () => check(game, null) };
}
