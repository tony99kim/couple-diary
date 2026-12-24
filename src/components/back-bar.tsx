"use client";

import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { leaveOrAsk } from "@/lib/leave-guard";

function parentOf(pathname: string): { href: string; label: string } {
  if (pathname.startsWith("/diary/")) return { href: "/diary", label: "일기 목록" };
  if (pathname.startsWith("/wish/plan/")) return { href: "/wish?kind=plan", label: "일정 목록" };
  if (pathname.startsWith("/wish/")) return { href: "/wish", label: "위시리스트" };
  if (["/guide", "/connect", "/account", "/feedback", "/operator"].includes(pathname)) return { href: "/settings", label: "설정" };
  return { href: "/", label: "홈" };
}

export function BackBar() {
  const pathname = usePathname();
  const router = useRouter();
  if (pathname === "/") return null;
  const { href, label } = parentOf(pathname);
  return (
    <button
      type="button"
      onClick={() => leaveOrAsk(() => router.push(href))}
      className="-mb-2 flex w-fit items-center gap-1 rounded-full bg-white/80 py-1.5 pl-2 pr-3.5 text-sm font-semibold text-stone-500 shadow-soft ring-1 ring-brand-100 backdrop-blur transition active:scale-[0.97]"
    >
      <ChevronLeft className="size-5" /> {label}
    </button>
  );
}
