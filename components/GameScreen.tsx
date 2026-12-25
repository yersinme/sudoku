"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { formatTime, isLocked, type Game } from "@/lib/game/state";
import { LEVEL_INFO } from "@/lib/sudoku/levels";
import { Board } from "./Board";
import { useGame } from "./useGame";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

const toolClass =
  "min-h-12 rounded-md border border-line bg-sheet px-1 py-2 font-medium hover:bg-peer disabled:opacity-45 disabled:hover:bg-sheet";
const mainClass = "min-h-12 rounded-md bg-pen px-5 py-3 font-semibold text-on-pen hover:opacity-90";

type Props = { initial: Game; onNewGame: () => void };

export function GameScreen({ initial, onNewGame }: Props) {
  const { game, dispatch, hint, hintBusy, offline, retry } = useGame(initial);
  const [selected, setSelected] = useState(() => Math.max(0, initial.puzzle.indexOf("0")));
  const [noteMode, setNoteMode] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const playing = game.status === "playing";
  const paused = game.status === "paused";
  const locked = isLocked(game, selected);

  const enter = (value: number, asNote: boolean) =>
    dispatch({ type: asNote ? "note" : "place", cell: selected, value });

  const askHint = async () => {
    const cell = await hint(selected);
    if (cell !== null) setSelected(cell);
  };

  const togglePause = () => dispatch({ type: paused ? "resume" : "pause" });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (dialog.current?.open || event.altKey) return;
    // event.code не зависит от раскладки: клавиша N работает и на русской.
    const { code } = event;
    if (event.ctrlKey || event.metaKey) {
      if (code !== "KeyZ") return;
      event.preventDefault();
      dispatch({ type: "undo" });
      return;
    }
    if (code === "KeyP") return togglePause();
    if (!playing) return;

    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (digit) {
      event.preventDefault();
      enter(Number(digit[1]), noteMode || event.shiftKey);
    } else if (ARROWS[code]) {
      event.preventDefault();
      const [dr, dc] = ARROWS[code];
      const row = (Math.floor(selected / 9) + dr + 9) % 9;
      const col = ((selected % 9) + dc + 9) % 9;
      setSelected(row * 9 + col);
    } else if (code === "Backspace" || code === "Delete") {
      event.preventDefault();
      dispatch({ type: "erase", cell: selected });
    } else if (code === "KeyN") {
      setNoteMode((on) => !on);
    } else if (code === "KeyH") {
      void askHint();
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const left = (digit: number) =>
    9 -
    [...game.values].filter((v, c) => v === String(digit) && !game.wrong.includes(c)).length;

  return (
    <main className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-8">
      <header className="mx-auto flex max-w-140 items-end justify-between gap-3 lg:max-w-none">
        <div>
          <Link href="/" className="text-pen underline underline-offset-4">
            Все уровни
          </Link>
          <h1 className="text-2xl font-bold">{LEVEL_INFO[game.level].name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-semibold tabular-nums" aria-label="Время">
            {formatTime(game.elapsed)}
          </span>
          {game.status !== "solved" && (
            <button type="button" onClick={togglePause} className={`${toolClass} px-4`}>
              {paused ? "Продолжить" : "Пауза"}
            </button>
          )}
        </div>
      </header>

      <div className="mt-4 grid grid-cols-[minmax(0,35rem)] justify-center gap-5 lg:grid-cols-[minmax(0,35rem)_minmax(0,20rem)] lg:justify-between lg:gap-10">
        <div className="relative w-full max-w-140">
          {paused ? (
            <div className="flex aspect-square w-full flex-col items-center justify-center gap-5 rounded-lg border-2 border-ink bg-sheet">
              <p className="text-2xl font-semibold">Пауза</p>
              <button type="button" onClick={togglePause} className={mainClass}>
                Продолжить
              </button>
            </div>
          ) : (
            <Board game={game} selected={selected} onSelect={setSelected} />
          )}
        </div>

        <div className="flex w-full max-w-140 flex-col gap-4">
          <p className="flex gap-6">
            <span className={game.mistakes ? "text-red" : "text-pencil"}>
              Ошибки: {game.mistakes}
            </span>
            <span className="text-pencil">Подсказки: {game.hints}</span>
          </p>

          {offline && (
            <div role="alert" className="rounded-md border border-red bg-bad p-3">
              <p>Нет связи с сервером, последний ход не проверен.</p>
              <button type="button" onClick={retry} className="mt-1 font-semibold underline">
                Проверить снова
              </button>
            </div>
          )}

          {game.status === "solved" ? (
            <div role="status" className="rounded-lg border-2 border-ink bg-sheet p-5">
              <h2 className="text-2xl font-bold">Решено!</h2>
              <p className="mt-1">
                {game.isRecord
                  ? `Новый рекорд уровня: ${formatTime(game.elapsed)}.`
                  : `Ваше время: ${formatTime(game.elapsed)}.`}
                {game.hints > 0 && " Игра с подсказками в рекорды не идёт."}
              </p>
              <button type="button" onClick={onNewGame} className={`${mainClass} mt-4 w-full`}>
                Сыграть ещё
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-9 gap-1.5 lg:grid-cols-3 lg:gap-2">
                {DIGITS.map((digit) => {
                  const rest = left(digit);
                  return (
                    <button
                      key={digit}
                      type="button"
                      disabled={!playing || locked || rest <= 0}
                      onClick={() => enter(digit, noteMode)}
                      aria-label={`${noteMode ? "Заметка" : "Цифра"} ${digit}, осталось ${Math.max(rest, 0)}`}
                      className="flex min-h-14 touch-manipulation flex-col items-center justify-center rounded-md border border-line bg-sheet hover:bg-peer disabled:opacity-45 disabled:hover:bg-sheet lg:min-h-18"
                    >
                      <span
                        className={`text-2xl leading-none font-semibold lg:text-3xl ${noteMode ? "text-pencil" : "text-pen"}`}
                      >
                        {digit}
                      </span>
                      <span className="mt-1 text-xs text-pencil">{Math.max(rest, 0)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-4 gap-1.5 text-[0.8125rem] sm:text-base lg:grid-cols-2 lg:gap-2">
                <button
                  type="button"
                  aria-pressed={noteMode}
                  disabled={!playing}
                  onClick={() => setNoteMode(!noteMode)}
                  className={noteMode ? "min-h-12 rounded-md bg-pen px-1 py-2 font-semibold text-on-pen" : toolClass}
                >
                  Заметки
                </button>
                <button
                  type="button"
                  disabled={!playing || game.history.length === 0}
                  onClick={() => dispatch({ type: "undo" })}
                  className={toolClass}
                >
                  Отменить
                </button>
                <button
                  type="button"
                  disabled={!playing || locked}
                  onClick={() => dispatch({ type: "erase", cell: selected })}
                  className={toolClass}
                >
                  Стереть
                </button>
                <button
                  type="button"
                  disabled={!playing || hintBusy}
                  onClick={askHint}
                  className={toolClass}
                >
                  Подсказка
                </button>
              </div>
              <button
                type="button"
                onClick={() => dialog.current?.showModal()}
                className="self-start text-pen underline underline-offset-4"
              >
                Начать новое поле
              </button>
              <p className="hidden text-sm text-pencil lg:block">
                С клавиатуры: стрелки и цифры, Shift + цифра для заметки, N режим заметок, H
                подсказка, P пауза, Ctrl + Z отмена.
              </p>
            </>
          )}
        </div>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="new-game-title"
        className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-lg border-2 border-ink bg-sheet p-5 text-ink backdrop:bg-black/50"
      >
        <h2 id="new-game-title" className="text-xl font-bold">
          Начать новое поле?
        </h2>
        <p className="mt-1 text-pencil">Текущая игра этого уровня пропадёт.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className={toolClass}>
            Играть дальше
          </button>
          <button type="button" onClick={onNewGame} className={mainClass}>
            Новое поле
          </button>
        </div>
      </dialog>
    </main>
  );
}
