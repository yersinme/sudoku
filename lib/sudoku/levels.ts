export const LEVELS = ["easy", "medium", "hard", "expert"] as const;

export type Level = (typeof LEVELS)[number];

export const LEVEL_INFO: Record<Level, { name: string; about: string }> = {
  easy: { name: "Лёгкий", about: "Много открытых цифр" },
  medium: { name: "Средний", about: "Цифр меньше, логика та же" },
  hard: { name: "Сложный", about: "Понадобятся заметки" },
  expert: { name: "Эксперт", about: "Простых приёмов не хватит" },
};

export function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}

/** Сколько подсказок даётся на одну партию. */
export const HINT_LIMIT = 3;

/** На какой ошибке заканчивается одиночная игра. В батле свой предел, его держит база. */
export const MISTAKE_LIMIT = 5;
