import { LevelList } from "@/components/LevelList";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10 sm:py-16">
      <h1 className="text-5xl font-bold tracking-tight">Судоку</h1>
      <p className="mt-3 text-lg text-pencil">
        Заполните поле так, чтобы в каждой строке, столбце и квадрате 3×3 цифры от 1 до 9 не
        повторялись.
      </p>
      <LevelList />
      <p className="mt-4 text-sm text-pencil">
        В рекорды идут игры без подсказок. Прогресс хранится в этом браузере.
      </p>
    </main>
  );
}
