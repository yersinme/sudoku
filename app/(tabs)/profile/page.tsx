import type { Metadata } from "next";
import { Profile } from "@/components/Profile";

export const metadata: Metadata = { title: "Профиль" };

type Props = { searchParams: Promise<{ auth?: string | string[] }> };

export default async function ProfilePage({ searchParams }: Props) {
  const { auth } = await searchParams;
  return <Profile authCode={typeof auth === "string" ? auth : undefined} />;
}
