"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  playDigit,
  playLine,
  playLose,
  playMistake,
  playStart,
  playTick,
  playWin,
} from "@/lib/game/sound";
import { createGame, formatTime, type Game } from "@/lib/game/state";
import { leaveRoom, sendMove, sendReady } from "@/lib/rooms/client";
import type { BattleState, RoomInside, RoomState } from "@/lib/rooms/types";
import { completedCells, PEERS } from "@/lib/sudoku/geometry";
import { LEVEL_INFO } from "@/lib/sudoku/levels";
import { Board } from "./Board";
import { Confetti } from "./Confetti";
import { Icon } from "./Icon";
import { Keypad } from "./Keypad";
import { cellFromArrow, digitFromCode } from "./keys";
import { Tile } from "./Tile";
import type { Wave } from "./useGame";

const LIVES = 3;
const NO_NOTES: number[] = Array(81).fill(0);

type Props = {
  roomId: string;
  room: RoomInside;
  battle: BattleState;
  failed: boolean;
  apply: (room: RoomState | null) => void;
  refresh: () => void;
  onClose: () => void;
};

export function Battle(props: Props) {
  const { room, battle, failed, refresh } = props;
  return (
    <div className="stage" data-level={room.level}>
      <main className="mx-auto max-w-5xl px-3 pt-3 pb-8 sm:px-6 sm:pt-6">
        <Race room={room} battle={battle} />
        {failed && !battle.result && (
          <p role="alert" className="mt-3 rounded-2xl bg-white p-3 font-bold text-bad">
            Нет связи. Вернитесь в течение 60 секунд, иначе победит соперник.
          </p>
        )}
        {battle.puzzle && battle.board ? (
          <Field {...props} puzzle={battle.puzzle} board={battle.board} />
        ) : (
          <Countdown startsIn={battle.startsIn} onStart={refresh} />
        )}
      </main>
      {battle.result && <Result {...props} />}
    </div>
  );
}

/** Две дорожки: кто ближе к финишу. */
function Race({ room, battle }: { room: RoomInside; battle: BattleState }) {
  const rival = room.players[room.isHost ? 1 : 0];
  const awayFor = rival?.awayFor ?? 0;
  const away = !battle.result && awayFor >= 8;
  return (
    <section aria-label="Ход батла" className="mx-auto max-w-140 rounded-2xl bg-stage-deep p-3 lg:max-w-none">
      <Lane name="Вы" done={battle.done} mistakes={battle.mistakes} total={battle.total} mine />
      <Lane name={battle.rival.nick ?? "Соперник"} {...battle.rival} total={battle.total} />
      {away && (
        <p role="status" className="mt-2 font-bold">
          Соперник пропал. Ждём его ещё {Math.max(0, 60 - awayFor)} с
        </p>
      )}
    </section>
  );
}

type LaneProps = { name: string; done: number; mistakes: number; total: number; mine?: boolean };

function Lane({ name, done, mistakes, total, mine }: LaneProps) {
  return (
    <div className="flex items-center gap-3 py-1">
      <span className="w-24 shrink-0 truncate font-extrabold sm:w-36">{name}</span>
      <div
        role="progressbar"
        aria-label={`Прогресс: ${name}`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-4 flex-1 overflow-hidden rounded-full bg-black/25"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${mine ? "bg-gold" : "bg-white"}`}
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <span className="w-11 shrink-0 text-right text-sm font-bold tabular-nums">
        {done}/{total}
      </span>
      <span className="flex shrink-0 gap-1" role="img" aria-label={`Ошибки: ${mistakes} из ${LIVES}`}>
        {Array.from({ length: LIVES }, (_, i) => (
          <span
            key={i}
            className={`flex size-4 items-center justify-center rounded-[4px] text-xs leading-none font-black ${
              i < mistakes ? "bg-white text-bad" : "bg-black/25"
            }`}
          >
            {i < mistakes ? "×" : ""}
          </span>
        ))}
      </span>
    </div>
  );
}

function Countdown({ startsIn, onStart }: { startsIn: number; onStart: () => void }) {
  const [left, setLeft] = useState(startsIn);
  const [first] = useState(startsIn);
  const seconds = Math.ceil(left / 1000);
  const start = useEffectEvent(onStart);

  // Отсчёт идёт от времени сервера, часы на устройстве могут врать.
  useEffect(() => {
    const end = performance.now() + first;
    let asked = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      setLeft(Math.max(0, end - now));
      if (now >= end + 30 && now - asked > 400) {
        asked = now;
        start();
      }
    }, 50);
    return () => clearInterval(timer);
  }, [first]);

  useEffect(() => {
    if (seconds >= 1 && seconds <= 3) playTick();
  }, [seconds]);

  return (
    <div role="timer" aria-live="assertive" className="flex min-h-[65dvh] flex-col items-center justify-center gap-8">
      {seconds > 3 ? (
        <p className="text-4xl font-black">Приготовьтесь</p>
      ) : seconds > 0 ? (
        <Tile key={seconds} digit={seconds} className="pop size-48 text-[8rem]" />
      ) : (
        <p className="pop text-5xl font-black">Вперёд!</p>
      )}
      <p className="text-lg">Поле у вас одинаковое</p>
    </div>
  );
}

type FieldProps = Props & { puzzle: string; board: string };

function Field({ roomId, room, battle, puzzle, board, apply }: FieldProps) {
  const router = useRouter();
  const [selected, setSelected] = useState(() => Math.max(0, puzzle.indexOf("0")));
  const [noteMode, setNoteMode] = useState(false);
  const [notes, setNotes] = useState(NO_NOTES);
  /** Ходы, на которые сервер ещё не ответил, и ошибки, которые ещё видно. */
  const [sent, setSent] = useState<Record<number, { value: number; wrong: boolean }>>({});
  const [wave, setWave] = useState<Wave | null>(null);
  const [lost, setLost] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const playing = battle.result === null;

  const game: Game = useMemo(() => {
    const values = [...board].map((v, c) => (v === "0" && sent[c] ? String(sent[c].value) : v));
    return {
      ...createGame(room.level, puzzle),
      values: values.join(""),
      wrong: Object.keys(sent).map(Number).filter((c) => sent[c].wrong && board[c] === "0"),
      notes,
    };
  }, [board, sent, notes, puzzle, room.level]);

  const locked = game.values[selected] !== "0";

  useEffect(() => {
    playStart();
  }, []);

  const forget = (cell: number) =>
    setSent((now) => {
      const next = { ...now };
      delete next[cell];
      return next;
    });

  const enter = async (value: number, asNote: boolean) => {
    if (!playing || locked) return;
    const cell = selected;
    const bit = 1 << (value - 1);
    if (asNote) {
      setNotes((now) => now.map((mask, c) => (c === cell ? mask ^ bit : mask)));
      return;
    }
    playDigit(value);
    setSent((now) => ({ ...now, [cell]: { value, wrong: false } }));
    try {
      const { ok, room: next } = await sendMove(roomId, battle.id, cell, value);
      apply(next);
      setLost(false);
      if (ok === false) {
        playMistake();
        navigator.vibrate?.(120);
        setSent((now) => ({ ...now, [cell]: { value, wrong: true } }));
        setTimeout(() => forget(cell), 900);
        return;
      }
      forget(cell);
      if (!ok || !next?.member || !next.battle?.board) return;
      setNotes((now) =>
        now.map((mask, c) => (c === cell ? 0 : PEERS[cell].includes(c) ? mask & ~bit : mask)),
      );
      const cells = completedCells(next.battle.board, cell, []);
      if (cells.length) {
        setWave((last) => ({ id: (last?.id ?? 0) + 1, from: cell, cells }));
        if (!next.battle.result) playLine();
      }
    } catch {
      forget(cell);
      setLost(true);
    }
  };

  const erase = () => setNotes((now) => now.map((mask, c) => (c === selected ? 0 : mask)));

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!playing || dialog.current?.open || event.altKey || event.ctrlKey || event.metaKey) return;
    const { code } = event;
    const digit = digitFromCode(code);
    const next = cellFromArrow(code, selected);
    if (digit) {
      event.preventDefault();
      void enter(digit, noteMode || event.shiftKey);
    } else if (next !== null) {
      event.preventDefault();
      setSelected(next);
    } else if (code === "Backspace" || code === "Delete") {
      erase();
    } else if (code === "KeyN") {
      setNoteMode((on) => !on);
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const surrender = async () => {
    try {
      await leaveRoom();
      router.push("/rooms");
    } catch {
      dialog.current?.close();
      setLost(true);
    }
  };

  const left = (digit: number) => 9 - [...board].filter((v) => v === String(digit)).length;
  const toolClass = "chunky flex min-h-14 items-center justify-center gap-2 rounded-xl px-2";

  return (
    <div className="mt-3 grid grid-cols-[minmax(0,35rem)] justify-center gap-3 lg:grid-cols-[minmax(0,35rem)_minmax(0,20rem)] lg:justify-between lg:gap-10">
      <div className="self-start rounded-2xl shadow-[0_8px_0_var(--stage-deep)]">
        <Board game={game} selected={selected} wave={wave} onSelect={setSelected} />
      </div>
      <div className="mt-1 flex flex-col gap-4 lg:mt-0">
        {lost && playing && (
          <p role="alert" className="rounded-2xl bg-white p-3 text-ink">
            Ход не дошёл до сервера. Поставьте цифру ещё раз.
          </p>
        )}
        <Keypad
          noteMode={noteMode}
          disabled={!playing || locked}
          left={left}
          onDigit={(digit) => void enter(digit, noteMode)}
          canErase={playing && notes[selected] !== 0}
          onErase={erase}
        />
        <div className="mt-1 grid gap-1.5 lg:grid-cols-2 lg:gap-x-2.5">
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
            disabled={!playing || !notes[selected]}
            onClick={erase}
            className={`${toolClass} max-lg:hidden`}
          >
            <Icon name="erase" />
            Стереть
          </button>
        </div>
        {playing && (
          <button
            type="button"
            onClick={() => dialog.current?.showModal()}
            className="mt-1 self-start font-bold underline underline-offset-4"
          >
            Сдаться
          </button>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="surrender-title"
        className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-3xl bg-white p-6 text-ink backdrop:bg-black/60"
      >
        <h2 id="surrender-title" className="text-2xl font-black">
          Сдаться?
        </h2>
        <p className="mt-1 text-muted">Победа достанется сопернику, а вы выйдете из комнаты.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 pb-1">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="chunky border-2 border-slate-200 py-3"
          >
            Играть дальше
          </button>
          <button type="button" onClick={surrender} className="chunky chunky-gold py-3">
            Сдаться
          </button>
        </div>
      </dialog>
    </div>
  );
}

const REASONS = {
  win: {
    solved: "Вы решили поле первым.",
    mistakes: "Соперник сделал три ошибки.",
    away: "Соперник не вернулся за 60 секунд.",
    left: "Соперник вышел из комнаты.",
  },
  lose: {
    solved: "Соперник решил поле первым.",
    mistakes: "Вы сделали три ошибки.",
    away: "Вас не было больше 60 секунд.",
    left: "Вы вышли из батла.",
  },
};

function Result({ roomId, room, battle, apply, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const won = battle.result === "win";
  const me = room.players[room.isHost ? 0 : 1];
  const rival = room.players[room.isHost ? 1 : 0];

  useEffect(() => {
    if (won) playWin();
    else playLose();
    panel.current?.focus();
  }, [won]);

  const rematch = async () => {
    setBusy(true);
    try {
      apply(await sendReady(roomId, !me?.ready, room.level));
      setError(false);
    } catch {
      setError(true);
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/55 p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="battle-result"
        tabIndex={-1}
        className="pop w-full max-w-sm rounded-3xl bg-white p-6 text-center text-ink outline-none"
      >
        <h2 id="battle-result" className="text-5xl font-black">
          {won ? "Победа!" : "Поражение"}
        </h2>
        <p className="mt-3 text-lg">{REASONS[won ? "win" : "lose"][battle.reason ?? "solved"]}</p>
        <p className="mt-1 text-muted">
          {LEVEL_INFO[room.level].name}, {formatTime(battle.elapsed)}. Счёт {battle.done}:
          {battle.rival.done}
        </p>
        {rival ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={rematch}
              className={`chunky mt-6 w-full py-4 text-xl font-black ${me?.ready ? "border-2 border-slate-200" : "chunky-gold"}`}
            >
              {me?.ready ? "Отменить реванш" : "Реванш"}
            </button>
            <p role="status" className="mt-4 min-h-6 font-bold">
              {me?.ready
                ? "Ждём ответа соперника"
                : rival.ready && rival.online
                  ? "Соперник хочет реванш!"
                  : ""}
            </p>
          </>
        ) : (
          <p className="mt-5 font-bold">Соперника в комнате уже нет.</p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-bad">
            Нет связи с сервером. Попробуйте ещё раз.
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-3 font-bold underline underline-offset-4"
        >
          Вернуться в комнату
        </button>
      </div>
      {won && <Confetti />}
    </div>
  );
}
