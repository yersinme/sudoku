"use client";

import { useState, type FormEvent } from "react";
import { createRoom } from "@/lib/rooms/client";
import { cleanRoomName } from "@/lib/rooms/input";
import type { Level } from "@/lib/sudoku/levels";
import { choice, LevelPicker } from "./LevelPicker";

type Props = { nick: string; onCreated: (id: string) => void; onCancel: () => void };

export function CreateRoom({ nick, onCreated, onCancel }: Props) {
  const [name, setName] = useState(nick);
  const [level, setLevel] = useState<Level>("easy");
  const [isPrivate, setPrivate] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = cleanRoomName(name);
    if (!cleaned) return setError("Название от 2 до 24 знаков, начинается с буквы или цифры.");
    setBusy(true);
    try {
      onCreated(await createRoom(cleaned, level, isPrivate));
    } catch {
      setError("Не получилось создать комнату. Попробуйте ещё раз.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-3xl bg-white p-5 text-ink">
      <h2 className="text-2xl font-black">Новая комната</h2>
      <label htmlFor="room-name" className="mt-4 block font-bold">
        Название
      </label>
      <input
        id="room-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={24}
        autoComplete="off"
        className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg font-bold outline-offset-0 focus-visible:outline-ink"
      />
      <LevelPicker level={level} onChange={setLevel} />
      <fieldset className="mt-4">
        <legend className="font-bold">Кто может войти</legend>
        <div className="mt-1 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={!isPrivate}
            onClick={() => setPrivate(false)}
            className={choice(!isPrivate)}
          >
            Все
          </button>
          <button
            type="button"
            aria-pressed={isPrivate}
            onClick={() => setPrivate(true)}
            className={choice(isPrivate)}
          >
            Только по коду
          </button>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="mt-3 text-bad">
          {error}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3 pb-1">
        <button type="button" onClick={onCancel} className="chunky border-2 border-slate-200 py-3.5">
          Отмена
        </button>
        <button type="submit" disabled={busy} className="chunky chunky-gold py-3.5">
          Создать
        </button>
      </div>
    </form>
  );
}
