import type { Metadata, Viewport } from "next";
import { AccountLoader } from "@/components/AccountLoader";
import { FriendsProvider } from "@/components/FriendsProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Судоку", template: "%s | Судоку" },
  description: "Судоку, где у каждой цифры свой цвет и своя нота. Четыре уровня, ранги и рекорды.",
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#17202e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="bg-ink font-sans antialiased">
        <AccountLoader />
        <FriendsProvider>{children}</FriendsProvider>
      </body>
    </html>
  );
}
