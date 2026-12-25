"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const TABS: { href: string; name: string; icon: IconName }[] = [
  { href: "/", name: "Играть", icon: "play" },
  { href: "/rooms", name: "Комнаты", icon: "rooms" },
  { href: "/profile", name: "Профиль", icon: "profile" },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Разделы"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <ul className="grid grid-cols-3 rounded-3xl bg-ink p-1.5 text-white">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-[1.15rem] py-2 text-sm font-bold transition-colors ${
                  active ? "bg-gold text-ink" : "hover:bg-white/10"
                }`}
              >
                <Icon name={tab.icon} />
                {tab.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
