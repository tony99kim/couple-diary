"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type MouseEvent } from "react";
import { BookOpen, Flower2, Menu, Settings } from "lucide-react";
import { BellStill, NoticeBell } from "@/components/notice-bell";
import { cx } from "@/components/ui";
import { leaveOrAsk } from "@/lib/leave-guard";
import { useBackClose } from "@/lib/use-back-close";

const more = [
  { href: "/settings", label: "설정", Icon: Settings },
  { href: "/guide", label: "사용설명서", Icon: BookOpen },
];
/** ☰ 안의 화면들. 하단 메뉴에 없어서 ☰에 색을 켜 줘요. */
const inMore = ["/settings", "/guide", "/updates", "/feedback", "/connect", "/account", "/backup", "/operator"];

const round = "relative flex size-10 items-center justify-center rounded-full shadow-soft ring-1 ring-brand-100 backdrop-blur transition active:scale-[0.95]";
const idle = "bg-white/80 text-stone-500";

const place = "absolute right-5 top-[max(1.5rem,env(safe-area-inset-top))] flex gap-2 md:right-8 md:top-10";

/** 새로고침하고 위쪽 버튼이 준비되기 전의 같은 모양. 어느 화면인지 여기서는 몰라서, 꽃은 globals.css가 홈에서만 보여 줘요. */
export function TopActionsStill() {
  return (
    <div aria-hidden className={cx(place, "z-10")}>
      <span className={cx("still-home-only", round, idle, "mr-12")}>
        <Flower2 className="size-5" strokeWidth={2.2} />
      </span>
      <BellStill />
      <span className={cx(round, idle)}>
        <Menu className="size-5" strokeWidth={2.2} />
      </span>
    </div>
  );
}

/** 오른쪽 위 버튼: 챙김 달력(홈에서만), 알림, ☰. 알림과 ☰는 어느 화면에서나 같은 자리예요. */
export function TopActions() {
  const pathname = usePathname();
  const router = useRouter();
  const menuButton = useRef<HTMLButtonElement>(null);
  // 다른 화면으로 가면 저절로 닫히게, 어느 화면에서 열었는지 기억해요
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  useBackClose(open, () => setOpenAt(null));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpenAt(null);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (href: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    setOpenAt(null);
    leaveOrAsk(() => router.push(href));
  };

  return (
    <div className={cx(place, open ? "z-30" : "z-10")}>
      {/* 홈은 휴대폰에 저장되는 화면이라 챙김 달력 내용은 여기에 넣지 않아요. 오른쪽 빈자리(mr-12)는 오늘의 도장 버튼 자리 (today-stamps.tsx, 홈이 그려요) */}
      {pathname === "/" && (
        <Link href="/cycle" aria-label="챙김 달력" className={cx(round, idle, "mr-12")}>
          <Flower2 className="size-5" strokeWidth={2.2} />
        </Link>
      )}
      <Suspense fallback={<BellStill open={pathname === "/notices"} />}>
        <NoticeBell />
      </Suspense>
      {open && <div aria-hidden className="fixed inset-0 bg-black/30" onClick={() => setOpenAt(null)} />}
      <button
        ref={menuButton}
        type="button"
        aria-label="더보기"
        aria-expanded={open}
        onClick={() => setOpenAt(open ? null : pathname)}
        className={cx(round, open || inMore.includes(pathname) ? "bg-brand-500 text-onbrand" : idle)}
      >
        <Menu className="size-5" strokeWidth={2.2} />
      </button>
      {open && (
        <ul className="absolute right-0 top-12 w-48 rounded-3xl bg-white p-2 shadow-soft ring-1 ring-brand-100">
          {more.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link href={href} onClick={go(href)} className="flex items-center gap-3 rounded-2xl px-3 py-3.5 text-[15px] font-semibold text-stone-700 active:bg-brand-50">
                <Icon className="size-5 text-brand-500" /> {label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
