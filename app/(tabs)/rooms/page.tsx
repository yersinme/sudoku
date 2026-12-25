import type { Metadata } from "next";
import { Rooms } from "@/components/Rooms";

export const metadata: Metadata = { title: "Комнаты" };

export default function RoomsPage() {
  return <Rooms />;
}
