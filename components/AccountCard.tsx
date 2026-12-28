"use client";

import { useState, type FormEvent } from "react";
import { changeNick, retryAccount, type Account } from "@/lib/account/client";
import { cleanNick } from "@/lib/account/nick";

const cardClass = "rounded-3xl bg-white p-5 text-ink";

export function Identity({ account }: { account: Account }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const nick = cleanNick(draft);
    if (!nick) {
      setError("От 2 до 16 знаков: буквы, цифры, пробел, точка, дефис, подчёркивание.");
      return;
    }
    setBusy(true);
    try {
      await changeNick(nick);
      setDraft(null);
      setError("");
    } catch {
      setError("Не получилось сохранить ник. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(account.publicId);
      setCopied(true);
    } catch {
      // Браузер не дал доступ к буферу: ID виден и его можно выделить.
    }
  };

  return (
    <section aria-label="Ник и ID" className={cardClass}>
      {draft === null ? (
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-2xl font-black break-words">{account.nick}</p>
          <button
            type="button"
            onClick={() => setDraft(account.nick)}
            className="shrink-0 font-bold underline underline-offset-4"
          >
            Изменить
          </button>
        </div>
      ) : (
        <form onSubmit={save}>
          <label htmlFor="nick" className="font-bold">
            Новый ник
          </label>
          <input
            id="nick"
            autoFocus
            value={draft}
            maxLength={16}
            autoComplete="off"
            aria-describedby={error ? "nick-error" : undefined}
            aria-invalid={Boolean(error)}
            onChange={(event) => setDraft(event.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg font-bold outline-offset-0 focus-visible:outline-ink"
          />
          {error && (
            <p id="nick-error" role="alert" className="mt-2 text-bad">
              {error}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3 pb-1">
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setError("");
              }}
              className="chunky border-2 border-slate-200 py-3"
            >
              Отмена
            </button>
            <button type="submit" disabled={busy} className="chunky chunky-gold py-3">
              Сохранить
            </button>
          </div>
        </form>
      )}
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
        <p>
          <span className="text-muted">ID</span>{" "}
          <span className="text-xl font-extrabold tracking-wider">{account.publicId}</span>
        </p>
        <button type="button" onClick={copy} className="font-bold underline underline-offset-4">
          {copied ? "Скопирован" : "Скопировать"}
        </button>
      </div>
    </section>
  );
}

export function AccountProblem() {
  return (
    <section role="alert" className={cardClass}>
      <p>Не удалось загрузить аккаунт. Играть можно, но результат не засчитается.</p>
      <button
        type="button"
        onClick={retryAccount}
        className="mt-2 font-bold underline underline-offset-4"
      >
        Попробовать снова
      </button>
    </section>
  );
}
