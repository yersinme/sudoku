"use client";

import { useState, type FormEvent } from "react";
import { JOIN_ERRORS, joinRoom } from "@/lib/rooms/client";
import { cleanCode } from "@/lib/rooms/input";

type Props = { roomId: string; onJoined: () => void };

/** Ввод кода закрытой комнаты. */
export function CodeForm({ roomId, onJoined }: Props) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = cleanCode(code);
    if (!cleaned) return setError(JOIN_ERRORS.need_code);
    setBusy(true);
    try {
      const result = await joinRoom(roomId, cleaned);
      if (result === "ok") onJoined();
      else setError(JOIN_ERRORS[result]);
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit}>
      <label htmlFor="room-code" className="font-bold">
        Код комнаты
      </label>
      <input
        id="room-code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        maxLength={9}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "room-code-error" : undefined}
        className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-center text-2xl font-black tracking-[0.25em] uppercase outline-offset-0 focus-visible:outline-ink"
      />
      {error && (
        <p id="room-code-error" role="alert" className="mt-2 text-bad">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="chunky chunky-gold mt-4 w-full py-3.5 text-lg">
        Войти
      </button>
    </form>
  );
}
