"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useTransition, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MonthSwipe } from "@/components/month-swipe";
import { cx } from "@/components/ui";
import { markSiblingMove, setArrival, takeArrival } from "@/lib/sibling-move";

export type Neighbor = { id: string; date: string } | null;

/** 일기 하나. 왼쪽으로 밀면 다음(더 나중에 쓴) 일기, 오른쪽으로 밀면 이전 일기로 가요. */
export function DiaryTurn({ id, query, prev, next, children }: { id: string; /** 옆 일기 주소에 이어 붙일 것 */ query: string; prev: Neighbor; next: Neighbor; children: ReactNode }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [pending, start] = useTransition();

  useLayoutEffect(() => {
    const way = takeArrival(id);
    if (!way || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    box.current?.animate([{ transform: `translateX(${way * 40}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "ease-out" });
  }, [id]);

  const go = (way: 1 | -1) => {
    const to = way === 1 ? next : prev;
    if (!to) return;
    setArrival(to.id, way);
    markSiblingMove();
    start(() => router.replace(`/diary/${to.id}${query}`));
  };
  const link = (to: Neighbor, way: 1 | -1) =>
    to ? (
      <Link
        replace
        href={`/diary/${to.id}${query}`}
        aria-label={`${way === 1 ? "다음" : "이전"} 일기, ${to.date}`}
        onNavigate={(e) => {
          e.preventDefault();
          go(way);
        }}
        className="flex items-center gap-1 rounded-full px-2 py-2 text-xs font-semibold text-stone-500 active:bg-brand-50"
      >
        {way === -1 && <ChevronLeft className="size-4" />}
        {to.date}
        {way === 1 && <ChevronRight className="size-4" />}
      </Link>
    ) : (
      <span />
    );

  return (
    <div className="overflow-x-clip">
      <div ref={box}>
        <MonthSwipe month={id} canPrev={!!prev} canNext={!!next} onMove={go} className={cx("flex flex-col gap-5 transition-opacity", pending && "opacity-50")}>
          {children}
          {(prev || next) && (
            <nav aria-label="다른 일기" className="-my-2 flex items-center justify-between">
              {link(prev, -1)}
              {link(next, 1)}
            </nav>
          )}
        </MonthSwipe>
      </div>
    </div>
  );
}
