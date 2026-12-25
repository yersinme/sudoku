"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useAccount } from "@/lib/account/client";
import { POINTS } from "@/lib/game/progress";
import { playDigit } from "@/lib/game/sound";
import { formatTime, isLocked, type Game } from "@/lib/game/state";
import { LEVEL_INFO } from "@/lib/sudoku/levels";
import { Board } from "./Board";
import { Confetti } from "./Confetti";
import { Icon } from "./Icon";
import { useGame } from "./useGame";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

const toolClass =
  "chunky flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[0.8125rem] sm:text-sm";

type Props = { initial: Game; onNewGame: () => void };

export function GameScreen({ initial, onNewGame }: Props) {
  const { game, dispatch, wave, hint, hintBusy, offline, retry } = useGame(initial);
  const [selected, setSelected] = useState(() => Math.max(0, initial.puzzle.indexOf("0")));
  const [noteMode, setNoteMode] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const { status: accountStatus } = useAccount();
  // Партию начали, когда аккаунта не было: сервер не сможет её засчитать.
  const uncounted = !game.id && (accountStatus === "ready" || accountStatus === "error");

  const playing = game.status === "playing";
  const paused = game.status === "paused";
  const locked = isLocked(game, selected);

  const enter = (value: number, asNote: boolean) => {
    if (!playing || locked) return;
    if (!asNote && game.values[selected] !== String(value)) playDigit(value);
    dispatch({ type: asNote ? "note" : "place", cell: selected, value });
  };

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
    <main className="mx-auto max-w-5xl px-3 pt-3 pb-8 sm:px-6 sm:pt-6">
      <header className="mx-auto flex max-w-140 items-center justify-between gap-3 lg:max-w-none">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="На главную"
            className="chunky flex size-12 items-center justify-center"
          >
            <Icon name="back" />
          </Link>
          <h1 className="text-2xl font-black">{LEVEL_INFO[game.level].name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-extrabold tabular-nums" aria-label="Время">
            {formatTime(game.elapsed)}
          </span>
          {game.status !== "solved" && (
            <button
              type="button"
              aria-label={paused ? "Продолжить" : "Пауза"}
              onClick={togglePause}
              className="chunky flex size-12 items-center justify-center"
            >
              <Icon name={paused ? "play" : "pause"} />
            </button>
          )}
        </div>
      </header>

      <div className="mt-5 grid grid-cols-[minmax(0,35rem)] justify-center gap-4 lg:grid-cols-[minmax(0,35rem)_minmax(0,20rem)] lg:justify-between lg:gap-10">
        <div className="self-start rounded-2xl shadow-[0_8px_0_var(--stage-deep)]">
          {paused ? (
            <div className="flex aspect-square w-full flex-col items-center justify-center gap-6 rounded-2xl border-[3px] border-ink bg-white text-ink">
              <p className="text-4xl font-black">Пауза</p>
              <button
                type="button"
                onClick={togglePause}
                className="chunky chunky-gold px-8 py-4 text-xl"
              >
                Продолжить
              </button>
            </div>
          ) : (
            <Board game={game} selected={selected} wave={wave} onSelect={setSelected} />
          )}
        </div>

        <div className="mt-2 flex flex-col gap-4 lg:mt-0">
          <p className="flex gap-6 font-bold">
            <span>Ошибки: {game.mistakes}</span>
            <span>Подсказки: {game.hints}</span>
          </p>

          {uncounted && game.status !== "solved" && (
            <p className="text-sm">
              Эта партия начата без аккаунта и в рекорды не попадёт. Новое поле засчитается.
            </p>
          )}

          {offline && (
            <div role="alert" className="rounded-2xl bg-white p-4 text-ink">
              <p>Нет связи с сервером, последний ход не проверен.</p>
              <button type="button" onClick={retry} className="mt-1 font-bold underline">
                Проверить снова
              </button>
            </div>
          )}

          {game.status === "solved" ? (
            <div role="status" className="rounded-3xl bg-white p-6 text-center text-ink">
              <h2 className="text-4xl font-black">{game.isRecord ? "Рекорд!" : "Решено!"}</h2>
              <p className="mt-2 text-lg">Ваше время: {formatTime(game.elapsed)}</p>
              {game.counted === false ? (
                <p className="mt-1 text-muted">
                  Эту партию начали без аккаунта, поэтому очки не начислены.
                </p>
              ) : (
                <p className="text-lg font-bold">+{POINTS[game.level]} очков</p>
              )}
              {game.hints > 0 && (
                <p className="mt-1 text-muted">Игра с подсказками в рекорды не идёт.</p>
              )}
              <button
                type="button"
                onClick={onNewGame}
                className="chunky chunky-gold mt-5 w-full py-4 text-xl font-black"
              >
                Сыграть ещё
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-9 gap-1.5 lg:grid-cols-3 lg:gap-x-2.5 lg:gap-y-3.5">
                {DIGITS.map((digit) => {
                  const rest = left(digit);
                  return (
                    <button
                      key={digit}
                      type="button"
                      data-digit={digit}
                      disabled={!playing || locked || rest <= 0}
                      onClick={() => enter(digit, noteMode)}
                      aria-label={`${noteMode ? "Заметка" : "Цифра"} ${digit}, осталось ${Math.max(rest, 0)}`}
                      className={`chunky flex min-h-15 flex-col items-center justify-center rounded-xl lg:min-h-18 ${
                        noteMode ? "text-(--digit)" : "chunky-digit"
                      }`}
                    >
                      <span className="text-2xl leading-none font-extrabold lg:text-3xl">{digit}</span>
                      <span className="mt-1 text-xs font-bold">{Math.max(rest, 0)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-1 grid grid-cols-4 gap-1.5 lg:grid-cols-2 lg:gap-x-2.5 lg:gap-y-3.5">
                <button
                  type="button"
                  aria-pressed={noteMode}
                  disabled={!playing}
                  onClick={() => setNoteMode(!noteMode)}
                  className={`${toolClass} ${noteMode ? "chunky-gold" : ""}`}
                >
                  <Icon name="notes" />
                  Заметки
                </button>
                <button
                  type="button"
                  disabled={!playing || game.history.length === 0}
                  onClick={() => dispatch({ type: "undo" })}
                  className={toolClass}
                >
                  <Icon name="undo" />
                  Отменить
                </button>
                <button
                  type="button"
                  disabled={!playing || locked}
                  onClick={() => dispatch({ type: "erase", cell: selected })}
                  className={toolClass}
                >
                  <Icon name="erase" />
                  Стереть
                </button>
                <button
                  type="button"
                  disabled={!playing || hintBusy}
                  onClick={askHint}
                  className={toolClass}
                >
                  <Icon name="hint" />
                  Подсказка
                </button>
              </div>
              <button
                type="button"
                onClick={() => dialog.current?.showModal()}
                className="mt-1 self-start font-bold underline underline-offset-4"
              >
                Начать новое поле
              </button>
              <p className="hidden text-sm lg:block">
                С клавиатуры: стрелки и цифры, Shift + цифра для заметки, N режим заметок, H
                подсказка, P пауза, Ctrl + Z отмена.
              </p>
            </>
          )}
        </div>
      </div>

      {game.status === "solved" && <Confetti />}

      <dialog
        ref={dialog}
        aria-labelledby="new-game-title"
        className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-3xl bg-white p-6 text-ink backdrop:bg-black/60"
      >
        <h2 id="new-game-title" className="text-2xl font-black">
          Начать новое поле?
        </h2>
        <p className="mt-1 text-muted">Текущая игра этого уровня пропадёт.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 pb-1">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="chunky border-2 border-slate-200 py-3"
          >
            Играть дальше
          </button>
          <button type="button" onClick={onNewGame} className="chunky chunky-gold py-3">
            Новое поле
          </button>
        </div>
      </dialog>
    </main>
  );
}
