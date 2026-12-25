const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

type Props = {
  noteMode: boolean;
  disabled: boolean;
  /** Сколько таких цифр ещё не поставлено. */
  left: (digit: number) => number;
  onDigit: (digit: number) => void;
};

export function Keypad({ noteMode, disabled, left, onDigit }: Props) {
  return (
    <div className="grid grid-cols-9 gap-1.5 lg:grid-cols-3 lg:gap-x-2.5 lg:gap-y-3.5">
      {DIGITS.map((digit) => {
        const rest = Math.max(left(digit), 0);
        return (
          <button
            key={digit}
            type="button"
            data-digit={digit}
            disabled={disabled || rest === 0}
            onClick={() => onDigit(digit)}
            aria-label={`${noteMode ? "Заметка" : "Цифра"} ${digit}, осталось ${rest}`}
            className={`chunky flex min-h-15 flex-col items-center justify-center rounded-xl lg:min-h-18 ${
              noteMode ? "text-(--digit)" : "chunky-digit"
            }`}
          >
            <span className="text-2xl leading-none font-extrabold lg:text-3xl">{digit}</span>
            <span className="mt-1 text-xs font-bold">{rest}</span>
          </button>
        );
      })}
    </div>
  );
}
