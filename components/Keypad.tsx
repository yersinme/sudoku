import { Icon } from "./Icon";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

type Props = {
  noteMode: boolean;
  disabled: boolean;
  /** Сколько таких цифр ещё не поставлено. */
  left: (digit: number) => number;
  onDigit: (digit: number) => void;
  canErase: boolean;
  onErase: () => void;
};

/** На телефоне два ряда крупных кнопок: девять цифр и «Стереть». На компьютере цифры 3 на 3. */
export function Keypad({ noteMode, disabled, left, onDigit, canErase, onErase }: Props) {
  return (
    <div className="grid grid-cols-5 gap-x-1.5 gap-y-2.5 lg:grid-cols-3 lg:gap-x-2.5 lg:gap-y-3.5">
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
            className={`chunky flex min-h-16 flex-col items-center justify-center rounded-xl lg:min-h-18 ${
              noteMode ? "text-(--digit)" : "chunky-digit"
            }`}
          >
            <span className="text-4xl leading-none font-extrabold lg:text-3xl">{digit}</span>
            <span className="mt-0.5 text-xs leading-none font-bold lg:mt-1">{rest}</span>
          </button>
        );
      })}
      <button
        type="button"
        disabled={!canErase}
        onClick={onErase}
        className="chunky flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.8125rem] lg:hidden"
      >
        <Icon name="erase" className="size-7" />
        Стереть
      </button>
    </div>
  );
}
