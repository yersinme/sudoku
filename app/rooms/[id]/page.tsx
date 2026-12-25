import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Room } from "@/components/Room";
import { isRoomId } from "@/lib/rooms/input";

export const metadata: Metadata = {
  title: "Комната",
  description: "Вас зовут сыграть в судоку один на один.",
};

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isRoomId(id)) notFound();
  return <Room key={id} id={id} />;
}
