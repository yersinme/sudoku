import type { Metadata } from "next";
import Link from "next/link";
import { Tile } from "@/components/Tile";

export const metadata: Metadata = { title: "Комнаты" };

const SIDES = [
  { name: "Вы", digits: [7, 2, 5, 9, 4, 1], className: "-rotate-6" },
  { name: "Соперник", digits: [3, 8, 6, 1], className: "rotate-6" },
];

export default function RoomsPage() {
  return (
    <div className="stage" data-level="medium">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-8 pb-32">
        <h1 className="text-4xl font-black tracking-tight">Комнаты</h1>
        <div className="my-auto py-8">
          <div aria-hidden className="flex items-center justify-center gap-7">
            {SIDES.map((side) => (
              <div key={side.name} className={side.className}>
                <div className="grid w-28 grid-cols-3 gap-1 rounded-2xl bg-white p-2 text-2xl">
                  {Array.from({ length: 9 }, (_, i) =>
                    side.digits[i] ? (
                      <Tile key={i} digit={side.digits[i]} className="aspect-square" />
                    ) : (
                      <span key={i} className="aspect-square rounded-md bg-slate-200" />
                    ),
                  )}
                </div>
                <p className="mt-2 text-center font-bold">{side.name}</p>
              </div>
            ))}
          </div>
          <h2 className="mt-10 text-center text-2xl font-extrabold text-balance">
            Здесь будут батлы один на один
          </h2>
          <p className="mt-3 text-center text-lg text-balance">
            Одинаковое поле у обоих, побеждает тот, кто решит первым. Комнаты ещё в разработке.
          </p>
        </div>
        <Link href="/" className="chunky chunky-gold block px-6 py-4 text-center text-lg">
          Пока потренироваться
        </Link>
      </main>
    </div>
  );
}
