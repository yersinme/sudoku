"use client";

import { useEffect, useState } from "react";
import { playDigit } from "@/lib/game/sound";

/** Живой квадрат 3×3: плитки сами меняются местами, а по нажатию играют свою ноту. */
export function LiveTiles() {
  // places[i] говорит, на каком месте стоит цифра i + 1.
  const [places, setPlaces] = useState([4, 0, 8, 2, 6, 1, 7, 3, 5]);
  const [hit, setHit] = useState({ digit: 0, count: 0 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      const a = Math.floor(Math.random() * 9);
      const b = (a + 1 + Math.floor(Math.random() * 8)) % 9;
      setPlaces((now) => now.map((place, i) => (i === a ? now[b] : i === b ? now[a] : place)));
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative mx-auto aspect-square w-[min(17rem,38dvh)] rounded-[2rem] bg-white shadow-[0_8px_0_var(--stage-deep)]">
      <div className="absolute inset-3">
        {places.map((place, i) => {
          const digit = i + 1;
          return (
            <button
              key={digit}
              type="button"
              aria-label={`Нота цифры ${digit}`}
              onClick={() => {
                playDigit(digit);
                setHit({ digit, count: hit.count + 1 });
              }}
              className="absolute top-0 left-0 size-1/3 p-1 transition-transform duration-500 ease-in-out"
              style={{
                transform: `translate(${(place % 3) * 100}%, ${Math.floor(place / 3) * 100}%)`,
              }}
            >
              <span
                key={hit.digit === digit ? hit.count : 0}
                data-digit={digit}
                className={`tile size-full text-[min(3rem,7dvh)] ${hit.digit === digit ? "pop" : ""}`}
              >
                {digit}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
