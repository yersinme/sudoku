import type { ReactNode } from "react";
import { digitOf } from "@/lib/friends/logic";
import { Tile } from "./Tile";

type Props = {
  publicId: string;
  nick: string;
  note: string;
  /** Для друзей: в сети или нет. */
  online?: boolean;
  children?: ReactNode;
};

/** Игрок в списке: плитка, ник, подпись и кнопки справа. */
export function PlayerRow({ publicId, nick, note, online, children }: Props) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="relative shrink-0">
        <Tile digit={digitOf(publicId)} className="size-11 text-2xl" />
        {online !== undefined && (
          <span
            aria-hidden
            className={`absolute -right-1 -bottom-1 size-4 rounded-full border-2 border-white ${
              online ? "bg-[#0d7a58]" : "bg-slate-400"
            }`}
          />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-extrabold">{nick}</p>
        <p className="truncate text-sm text-muted">{note}</p>
      </div>
      {children}
    </li>
  );
}
