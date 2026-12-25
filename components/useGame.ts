"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { fetchCheck, fetchHint } from "@/lib/game/client";
import { reduce, type Game } from "@/lib/game/state";
import { addResult, saveGame } from "@/lib/game/storage";

export function useGame(initial: Game) {
  const [game, dispatch] = useReducer(reduce, initial);
  const [offline, setOffline] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);
  const lastSent = useRef(initial.puzzle);
  const { puzzle, values, lastMove, status, isRecord } = game;

  const check = useCallback(
    async (board: string, move: number | null) => {
      try {
        const result = await fetchCheck(puzzle, board);
        dispatch({ type: "checked", board, move, ...result });
        setOffline(false);
      } catch {
        setOffline(true);
      }
    },
    [puzzle],
  );

  // Каждое изменение поля проверяет сервер.
  useEffect(() => {
    if (lastSent.current === values) return;
    lastSent.current = values;
    void check(values, lastMove);
  }, [values, lastMove, check]);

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
    saveGame(game);
  }, [game]);

  useEffect(() => {
    if (status !== "solved" || isRecord !== null) return;
    dispatch({ type: "recorded", isRecord: addResult(game) });
  }, [status, isRecord, game]);

  /** Возвращает открытую клетку, чтобы её можно было выделить. */
  const hint = async (cell: number) => {
    if (hintBusy || status !== "playing") return null;
    setHintBusy(true);
    try {
      const result = await fetchHint(puzzle, values, cell);
      dispatch({ type: "hint", ...result });
      setOffline(false);
      return result.cell;
    } catch {
      setOffline(true);
      return null;
    } finally {
      setHintBusy(false);
    }
  };

  return { game, dispatch, hint, hintBusy, offline, retry: () => check(values, null) };
}
