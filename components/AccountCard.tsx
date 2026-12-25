"use client";

import { useState, type FormEvent } from "react";
import {
  changeNick,
  goToGoogle,
  logOut,
  retryAccount,
  useAccount,
  type Account,
} from "@/lib/account/client";
import { cleanNick } from "@/lib/account/nick";

const SAVED = { good: true, text: "Аккаунт сохранён. Теперь в него можно войти с любого устройства." };
const NOTICES: Record<string, { good: boolean; text: string }> = {
  saved: SAVED,
  cancelled: { good: false, text: "Вход через Google отменён. Ничего не изменилось." },
  error: { good: false, text: "Не получилось войти через Google. Попробуйте ещё раз." },
};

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

export function SaveAccount({ account }: { account: Account }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await action();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <section aria-label="Сохранение аккаунта" className={cardClass}>
      {account.saved ? (
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">Сохранён через Google</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(logOut)}
            className="font-bold underline underline-offset-4"
          >
            Выйти
          </button>
        </div>
      ) : (
        <>
          <p>
            Сейчас вы гость. Если очистить браузер, аккаунт пропадёт. Привяжите Google: ID, ник и
            рекорды останутся.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => goToGoogle("link"))}
            className="chunky chunky-gold mt-4 w-full py-4 text-lg"
          >
            Сохранить через Google
          </button>
          <p className="mt-5">
            Уже сохраняли аккаунт?{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => goToGoogle("login"))}
              className="font-bold underline underline-offset-4"
            >
              Войти в него
            </button>
            . Этот гостевой аккаунт будет потерян.
          </p>
        </>
      )}
      {failed && (
        <p role="alert" className="mt-3 text-bad">
          Не получилось. Попробуйте ещё раз.
        </p>
      )}
    </section>
  );
}

export function AuthNotice({ code }: { code?: string }) {
  const { account } = useAccount();
  if (code === "exists" && account && !account.saved) {
    return (
      <p role="status" className={`${cardClass} mb-5`}>
        Этот Google уже привязан к другому аккаунту. Чтобы открыть его, нажмите ниже «Войти в него».
      </p>
    );
  }
  const notice = code ? NOTICES[code] : undefined;
  if (!notice) return null;
  return (
    <p role="status" className={`${cardClass} mb-5 font-bold ${notice.good ? "" : "text-bad"}`}>
      {notice.text}
    </p>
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
