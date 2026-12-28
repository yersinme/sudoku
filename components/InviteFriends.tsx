"use client";

import { useState } from "react";
import { useFriends } from "./FriendsProvider";
import { PlayerRow } from "./PlayerRow";

/** Друзья в сети, которых можно позвать в эту комнату. */
export function InviteFriends() {
  const { data, invited, invite } = useFriends();
  const [failed, setFailed] = useState(false);
  if (!data || data.friends.length === 0) return null;

  const online = data.friends.filter((friend) => friend.online);

  return (
    <section aria-label="Друзья в сети" className="rounded-3xl bg-white p-5 text-ink">
      <h2 className="text-xl font-black">Друзья в сети</h2>
      {online.length === 0 && <p className="mt-1 text-muted">Сейчас никого. Отправьте ссылку.</p>}
      <ul className="mt-1 divide-y divide-slate-200">
        {online.map((friend) => {
          const called = invited.includes(friend.publicId);
          return (
            <PlayerRow key={friend.publicId} {...friend} note={friend.busy ? "Играет батл" : "В сети"}>
              <button
                type="button"
                disabled={called || friend.busy}
                onClick={async () => setFailed(!(await invite(friend.publicId)))}
                className="chunky chunky-gold shrink-0 px-4 py-2.5"
              >
                {called ? "Позвали" : "Позвать"}
              </button>
            </PlayerRow>
          );
        })}
      </ul>
      {failed && (
        <p role="alert" className="mt-2 text-bad">
          Не получилось позвать. Попробуйте ещё раз.
        </p>
      )}
    </section>
  );
}
