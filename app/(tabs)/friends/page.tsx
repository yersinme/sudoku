import type { Metadata } from "next";
import { Friends } from "@/components/Friends";

export const metadata: Metadata = { title: "Друзья" };

export default function FriendsPage() {
  return <Friends />;
}
