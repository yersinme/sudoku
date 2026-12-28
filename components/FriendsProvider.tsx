"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { loadAccount } from "@/lib/account/client";
import { fetchFriends, inviteFriend } from "@/lib/friends/client";
import type { FriendsState } from "@/lib/friends/types";
import { useLive } from "@/lib/rooms/client";
import { InviteBanner } from "./InviteBanner";

type Value = {
  /** null: аккаунта нет, undefined: ещё загружаем. */
  data: FriendsState | null | undefined;
  failed: boolean;
  apply: (state: FriendsState) => void;
  refresh: () => void;
  /** Кого только что позвали в комнату. */
  invited: string[];
  /** Зовёт друга в мою комнату. false, если не вышло. */
  invite: (publicId: string) => Promise<boolean>;
};

const FriendsContext = createContext<Value | null>(null);

export function useFriends(): Value {
  const value = useContext(FriendsContext);
  if (!value) throw new Error("FriendsProvider is missing");
  return value;
}

const load = async () => ((await loadAccount()).account ? fetchFriends() : null);
// Каждый запрос заодно отмечает, что игрок в сети. Свёрнутая вкладка молчит.
const LIVE = { delay: (data: FriendsState | null | undefined) => (data === null ? 60_000 : 8000) };

export function FriendsProvider({ children }: { children: React.ReactNode }) {
  const { data, failed, apply, refresh } = useLive<FriendsState | null>(load, LIVE);
  const [invited, setInvited] = useState<string[]>([]);

  const invite = useCallback(async (publicId: string) => {
    try {
      if ((await inviteFriend(publicId)) !== "ok") return false;
    } catch {
      return false;
    }
    setInvited((now) => [...now, publicId]);
    // Через полминуты можно позвать ещё раз.
    setTimeout(() => setInvited((now) => now.filter((id) => id !== publicId)), 30_000);
    return true;
  }, []);

  return (
    <FriendsContext value={{ data, failed, apply, refresh, invited, invite }}>
      {children}
      <InviteBanner invites={data?.invites ?? []} refresh={refresh} />
    </FriendsContext>
  );
}
