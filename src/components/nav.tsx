"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { leaveOrAsk } from "@/lib/leave-guard";
import { scrollToTop } from "@/lib/scroll-top";
import { BookHeart, House, MapPinned, NotebookPen, Settings } from "lucide-react";

const tabs = [
  { href: "/", label: "홈", Icon: House },
  { href: "/diary", label: "일기", Icon: BookHeart },
  { href: "/wish", label: "위시", Icon: MapPinned },
  { href: "/note", label: "노트", Icon: NotebookPen },
  { href: "/settings", label: "설정", Icon: Settings },
];

export function Nav() {
  return <NavBar pathname={usePathname()} />;
}

const subscribe = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
};

/** 화면 주소를 아직 못 받았을 때(배포 직후·느린 연결) 보이는 하단바. 주소창 경로로 현재 탭을 표시해요. */
export function NavFallback() {
  const pathname = useSyncExternalStore(subscribe, () => window.location.pathname, () => "");
  return <NavBar pathname={pathname} />;
}

export function NavBar({ pathname }: { pathname: string }) {
  const router = useRouter();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <ul className="mx-auto flex max-w-md items-center md:max-w-lg justify-between rounded-full bg-white/90 p-1.5 shadow-soft ring-1 ring-brand-100 backdrop-blur-xl">
        {tabs.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" || pathname.startsWith("/prayer") || pathname.startsWith("/mood") || pathname.startsWith("/cycle") : href === "/settings" && ["/guide", "/feedback", "/connect", "/account", "/operator"].includes(pathname) ? true : pathname === href || pathname.startsWith(`${href}/`); // "/note"가 "/notices"에 켜지지 않게
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  // 보고 있는 탭을 다시 누르면 맨 위로 올라가요
                  if (pathname === href && window.scrollY > 0) return scrollToTop();
                  leaveOrAsk(() => router.push(href));
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] font-semibold leading-4 transition ${
                  active ? "bg-brand-500 text-onbrand shadow-[0_6px_16px_-6px_rgb(236_90_126/0.6)]" : "text-stone-500"
                }`}
              >
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                <span className="whitespace-nowrap">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
