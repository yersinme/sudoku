"use client";

import { useEffect, useRef } from "react";
import type { Game } from "@/lib/game/state";
import { colOf, PEERS, rowOf } from "@/lib/sudoku/geometry";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

type Props = { game: Game; selected: number; onSelect: (cell: number) => void };

export function Board({ game, selected, onSelect }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const picked = game.values[selected];

  // При управлении стрелками фокус идёт за выделением.
  useEffect(() => {
    if (!root.current?.contains(document.activeElement)) return;
    root.current.querySelector<HTMLElement>(`[data-cell="${selected}"]`)?.focus();
  }, [selected]);

  return (
    <div
      ref={root}
      role="group"
      aria-label="Поле судоку"
      className="grid aspect-square w-full grid-cols-9 grid-rows-9 overflow-hidden rounded-lg border-2 border-ink bg-sheet"
    >
      {[...game.values].map((value, cell) => {
        const given = game.puzzle[cell] !== "0";
        const hinted = game.hinted.includes(cell);
        const wrong = game.wrong.includes(cell);
        const notes = DIGITS.filter((d) => game.notes[cell] & (1 << (d - 1)));

        const background =
          cell === selected
            ? "bg-picked"
            : wrong
              ? "bg-bad"
              : value !== "0" && value === picked
                ? "bg-same"
                : PEERS[selected].includes(cell)
                  ? "bg-peer"
                  : "";
        const color = wrong
          ? "text-red underline decoration-2 underline-offset-4"
          : hinted
            ? "text-hint"
            : given
              ? "font-semibold"
              : "text-pen";
        const right = colOf(cell) === 8 ? "" : colOf(cell) % 3 === 2 ? "border-r-2 border-r-ink" : "border-r border-r-line";
        const bottom = rowOf(cell) === 8 ? "" : rowOf(cell) % 3 === 2 ? "border-b-2 border-b-ink" : "border-b border-b-line";

        const content =
          value !== "0"
            ? `${value}${wrong ? ", ошибка" : hinted ? ", подсказка" : given ? ", дано" : ""}`
            : notes.length
              ? `заметки ${notes.join(", ")}`
              : "пусто";

        return (
          <button
            key={cell}
            type="button"
            data-cell={cell}
            tabIndex={cell === selected ? 0 : -1}
            aria-label={`Строка ${rowOf(cell) + 1}, столбец ${colOf(cell) + 1}: ${content}`}
            aria-pressed={cell === selected}
            onClick={() => onSelect(cell)}
            className={`flex min-w-0 touch-manipulation items-center justify-center text-[clamp(1.25rem,6vw,2rem)] leading-none select-none focus-visible:-outline-offset-3 ${background} ${color} ${right} ${bottom}`}
          >
            {value !== "0" ? (
              value
            ) : notes.length ? (
              <span className="grid size-full grid-cols-3 grid-rows-3 place-items-center p-0.5 text-[clamp(0.5rem,2.4vw,0.8rem)] text-pencil">
                {DIGITS.map((d) => (
                  <span key={d}>{notes.includes(d) ? d : ""}</span>
                ))}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
