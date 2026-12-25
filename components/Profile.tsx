"use client";

import { useAccount } from "@/lib/account/client";
import { POINTS } from "@/lib/game/progress";
import { playDigit } from "@/lib/game/sound";
import { formatTime } from "@/lib/game/state";
import { saveSound } from "@/lib/game/storage";
import { LEVEL_INFO, LEVELS } from "@/lib/sudoku/levels";
import { AccountProblem, AuthNotice, Identity, SaveAccount } from "./AccountCard";
import { Tile } from "./Tile";
import { useSaved } from "./useSaved";

export function Profile({ authCode }: { authCode?: string }) {
  const { status, account } = useAccount();
  const { records, progress, sound } = useSaved();
  const { rank, number, points, next, fill } = progress;

  const toggleSound = () => {
    saveSound(!sound);
    if (!sound) playDigit(5);
  };

  return (
    <div className="stage" data-level="expert">
      <main className="mx-auto max-w-md px-5 pt-8 pb-32">
        <h1 className="sr-only">Профиль</h1>
        <AuthNotice code={authCode} />
        <div className="flex items-center gap-4">
          <Tile digit={number} className="size-20 shrink-0 -rotate-6 text-5xl" />
          <div>
            <p className="text-3xl font-black">{rank}</p>
            <p className="text-lg">Очки: {points}</p>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="Путь до следующего ранга"
          aria-valuenow={Math.round(fill * 100)}
          className="mt-5 h-5 overflow-hidden rounded-full bg-stage-deep p-1"
        >
          <div
            className="h-full min-w-3 rounded-full bg-gold transition-[width] duration-700"
            style={{ width: `${fill * 100}%` }}
          />
        </div>
        <p className="mt-2">
          {next ? `До ранга «${next.name}» не хватает очков: ${next.left}` : "Это высший ранг"}
        </p>

        <div className="mt-6 grid gap-4">
          {status === "loading" && <p className="font-bold">Загружаем аккаунт…</p>}
          {status === "error" && <AccountProblem />}
          {account && <Identity account={account} />}
          {account && <SaveAccount account={account} />}
        </div>

        <table className="mt-4 w-full overflow-hidden rounded-3xl bg-white text-left text-ink">
          <caption className="sr-only">Результаты по уровням</caption>
          <thead className="text-sm text-muted">
            <tr>
              <th className="py-3 pl-5 font-medium">Уровень</th>
              <th className="py-3 text-right font-medium">Решено</th>
              <th className="py-3 pr-5 text-right font-medium">Рекорд</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {LEVELS.map((level) => (
              <tr key={level} className="border-t border-slate-200">
                <th className="py-3 pl-5 font-bold">
                  {LEVEL_INFO[level].name}
                  <span className="block text-sm font-normal text-muted">
                    +{POINTS[level]} очков за поле
                  </span>
                </th>
                <td className="text-right text-xl font-extrabold">{records[level].solved}</td>
                <td className="pr-5 text-right text-xl font-extrabold">
                  {records[level].best !== null ? formatTime(records[level].best) : "нет"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <button
          type="button"
          role="switch"
          aria-checked={sound}
          onClick={toggleSound}
          className="chunky mt-5 flex w-full items-center justify-between px-5 py-4 text-lg"
        >
          Звуки
          <span className={`flex h-8 w-14 rounded-full p-1 ${sound ? "justify-end bg-[#0d7a58]" : "bg-slate-400"}`}>
            <span className="size-6 rounded-full bg-white" />
          </span>
        </button>

        <p className="mt-6 text-sm">
          {status === "off"
            ? "Прогресс хранится в этом браузере."
            : "Незаконченные партии хранятся в этом браузере, рекорды в аккаунте."}
        </p>
      </main>
    </div>
  );
}
