"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { acceptInvite, declineInvite } from "@/lib/friends/client";
import type { Invite } from "@/lib/friends/types";
import { playStart } from "@/lib/game/sound";
import { JOIN_ERRORS } from "@/lib/rooms/client";
import { LEVEL_INFO } from "@/lib/sudoku/levels";

/** Повторное приглашение в ту же комнату считается новым. */
const keyOf = (invite: Invite) => invite.room + invite.at;

type Props = { invites: Invite[]; refresh: () => void };

/** Приглашение поверх любого экрана, кроме самой комнаты: батл не отвлекаем. */
export function InviteBanner({ invites, refresh }: Props) {
  const router = useRouter();
  const inRoom = usePathname().startsWith("/rooms/");
  const [hidden, setHidden] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const invite = inRoom ? undefined : invites.find((i) => !hidden.includes(keyOf(i)));
  const key = invite && keyOf(invite);

  useEffect(() => {
    if (key) playStart();
  }, [key]);

  if (!invite && !error) return null;

  const accept = async (target: Invite) => {
    setBusy(true);
    try {
      const result = await acceptInvite(target.room);
      if (result === "ok") {
        router.push(`/rooms/${target.room}`);
      } else {
        setHidden((now) => [...now, keyOf(target)]);
        setError(result === "not_found" ? "Приглашение уже не действует." : JOIN_ERRORS[result]);
      }
      refresh();
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
    }
    setBusy(false);
  };

  const decline = (target: Invite) => {
    setHidden((now) => [...now, keyOf(target)]);
    setError("");
    // Если не дойдёт, приглашение само погаснет через 5 минут.
    declineInvite(target.room).catch(() => {});
  };

  return (
    <aside
      aria-label="Приглашение в комнату"
      className="fixed inset-x-0 top-0 z-20 mx-auto max-w-md px-3 pt-[max(0.75rem,env(safe-area-inset-top))]"
    >
      <div className="pop rounded-3xl bg-white p-4 text-ink shadow-[0_6px_0_rgb(0_0_0/0.3)]">
        {error && (
          <p role="alert" className="mb-3 font-bold text-bad">
            {error}
          </p>
        )}
        {invite ? (
          <>
            <p role="status" className="text-lg font-extrabold break-words">
              {invite.nick} зовёт вас в батл
            </p>
            <p className="text-sm text-muted">Уровень: {LEVEL_INFO[invite.level].name}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 pb-1">
              <button
                type="button"
                onClick={() => decline(invite)}
                className="chunky border-2 border-slate-200 py-3"
              >
                Не сейчас
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => accept(invite)}
                className="chunky chunky-gold py-3"
              >
                Войти
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setError("")}
            className="font-bold underline underline-offset-4"
          >
            Понятно
          </button>
        )}
      </div>
    </aside>
  );
}
