"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { leaveOrAsk } from "@/lib/leave-guard";
import { BookHeart, House, MapPinned, Settings } from "lucide-react";

const tabs = [
  { href: "/", label: "홈", Icon: House },
  { href: "/diary", label: "일기", Icon: BookHeart },
  { href: "/wish", label: "위시", Icon: MapPinned },
  { href: "/settings", label: "설정", Icon: Settings },
];

export function Nav() {
  return <NavBar pathname={usePathname()} />;
}

export function NavBar({ pathname }: { pathname: string }) {
  const router = useRouter();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <ul className="mx-auto flex max-w-md items-center md:max-w-lg justify-between rounded-full bg-white/90 p-1.5 shadow-soft ring-1 ring-brand-100 backdrop-blur-xl">
        {tabs.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" || pathname.startsWith("/prayer") || pathname.startsWith("/mood") : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  leaveOrAsk(() => router.push(href));
                }}
                className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-semibold transition ${
                  active ? "bg-brand-500 text-onbrand shadow-[0_6px_16px_-6px_rgb(236_90_126/0.6)]" : "text-stone-400"
                }`}
              >
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                <span className={active ? "" : "hidden md:inline"}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
