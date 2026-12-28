import { LEVEL_INFO, LEVELS, type Level } from "@/lib/sudoku/levels";

export const choice = (active: boolean) =>
  `rounded-xl border-2 px-2 py-3 font-bold ${
    active ? "border-ink bg-gold" : "border-slate-300 hover:bg-slate-100"
  }`;

export function LevelPicker({ level, onChange }: { level: Level; onChange: (l: Level) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="font-bold">Уровень</legend>
      <div className="mt-1 grid grid-cols-2 gap-2">
        {LEVELS.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={l === level}
            onClick={() => onChange(l)}
            className={choice(l === level)}
          >
            {LEVEL_INFO[l].name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
