"use client";

import { useEffect, useRef } from "react";
import type { Game } from "@/lib/game/state";
import { colOf, PEERS, rowOf } from "@/lib/sudoku/geometry";
import type { Wave } from "./useGame";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

type Props = {
  game: Game;
  selected: number;
  wave: Wave | null;
  onSelect: (cell: number) => void;
};

const distance = (a: number, b: number) =>
  Math.max(Math.abs(rowOf(a) - rowOf(b)), Math.abs(colOf(a) - colOf(b)));

export function Board({ game, selected, wave, onSelect }: Props) {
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
      className="grid aspect-square w-full grid-cols-9 grid-rows-9 overflow-hidden rounded-2xl border-[3px] border-ink bg-white text-ink"
    >
      {[...game.values].map((value, cell) => {
        const given = game.puzzle[cell] !== "0";
        const hinted = game.hinted.includes(cell);
        const wrong = game.wrong.includes(cell);
        const notes = DIGITS.filter((d) => game.notes[cell] & (1 << (d - 1)));

        const background =
          cell === selected
            ? "bg-gold"
            : value !== "0" && value === picked
              ? "bg-stage/35"
              : PEERS[selected].includes(cell)
                ? "bg-stage/12"
                : "";
        const right = colOf(cell) === 8 ? "" : colOf(cell) % 3 === 2 ? "border-r-2 border-r-ink" : "border-r border-r-slate-300";
        const bottom = rowOf(cell) === 8 ? "" : rowOf(cell) % 3 === 2 ? "border-b-2 border-b-ink" : "border-b border-b-slate-300";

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
            className={`relative flex min-w-0 touch-manipulation items-center justify-center text-[clamp(1.3rem,6.2vw,2.1rem)] leading-none select-none focus-visible:-outline-offset-3 focus-visible:outline-ink ${background} ${right} ${bottom}`}
          >
            {value !== "0" ? (
              given ? (
                <span className="font-extrabold">{value}</span>
              ) : wrong ? (
                <span className="shake flex size-[86%] items-center justify-center rounded-[0.24em] border-[3px] border-bad bg-white font-extrabold text-bad line-through decoration-[3px]">
                  {value}
                </span>
              ) : (
                <span key={value} data-digit={value} className="tile pop size-[86%]">
                  {value}
                  {hinted && (
                    <span className="absolute top-[12%] right-[12%] size-[0.24em] rounded-full bg-white" />
                  )}
                </span>
              )
            ) : notes.length ? (
              <span className="grid size-full grid-cols-3 grid-rows-3 place-items-center p-0.5 text-[clamp(0.55rem,2.6vw,0.85rem)] font-bold text-muted">
                {DIGITS.map((d) => (
                  <span key={d}>{notes.includes(d) ? d : ""}</span>
                ))}
              </span>
            ) : null}
            {wave?.cells.includes(cell) && (
              <span
                key={wave.id}
                className="wave pointer-events-none absolute inset-0 bg-gold"
                style={{ animationDelay: `${distance(cell, wave.from) * 55}ms` }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
