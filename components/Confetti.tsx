import type { CSSProperties } from "react";
import { Tile } from "./Tile";

// Дождь из цветных плиток. Числа подобраны так, чтобы плитки падали вразнобой.
const PIECES = Array.from({ length: 45 }, (_, i) => ({
  digit: (i % 9) + 1,
  left: (i * 37) % 100,
  delay: ((i * 53) % 90) / 60,
  size: 1 + ((i * 7) % 5) / 4,
  spin: ((i * 97) % 720) - 360,
}));

export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {PIECES.map((piece, i) => (
        <Tile
          key={i}
          digit={piece.digit}
          className="confetti absolute top-0 size-[1.5em]"
          style={
            {
              left: `${piece.left}%`,
              fontSize: `${piece.size}rem`,
              animationDelay: `${piece.delay}s`,
              "--spin": `${piece.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
