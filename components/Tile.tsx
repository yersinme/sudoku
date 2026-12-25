import type { CSSProperties } from "react";

type Props = { digit: number; className?: string; style?: CSSProperties };

/** Цветная плитка с цифрой. Размер задаёт родитель. */
export function Tile({ digit, className = "", style }: Props) {
  return (
    <span data-digit={digit} className={`tile ${className}`} style={style}>
      {digit}
    </span>
  );
}
