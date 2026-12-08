"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "홈", emoji: "🏠" },
  { href: "/diary", label: "일기", emoji: "📔" },
  { href: "/wish", label: "위시", emoji: "📍" },
  { href: "/settings", label: "설정", emoji: "⚙️" },
];

export function Nav() {
  return <NavBar pathname={usePathname()} />;
}

export function NavBar({ pathname }: { pathname: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-rose-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-md">
        {tabs.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active ? "font-semibold text-rose-500" : "text-stone-400"}`}
              >
                <span className="text-xl">{t.emoji}</span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
