import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameLoader } from "@/components/GameLoader";
import { isLevel, LEVEL_INFO } from "@/lib/sudoku/levels";

type Props = { params: Promise<{ level: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { level } = await params;
  return { title: isLevel(level) ? LEVEL_INFO[level].name : "Не найдено" };
}

export default async function GamePage({ params }: Props) {
  const { level } = await params;
  if (!isLevel(level)) notFound();
  return (
    <div className="stage" data-level={level}>
      <GameLoader level={level} />
    </div>
  );
}
