"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DiaryPeekCard } from "@/components/diary-peek";
import { MonthSwipe, type SwipeHandle } from "@/components/month-swipe";
import { markSiblingMove, setArriving, type DiaryPeek } from "@/lib/sibling-move";

/** day: 맨 아래 버튼에 적는 짧은 날짜 */
export type Neighbor = (DiaryPeek & { day: string }) | null;

/** 일기 하나. 왼쪽으로 밀면 다음(더 나중에 쓴) 일기, 오른쪽으로 밀면 이전 일기로 가요. 넘기는 동안 옆 일기의 글이 따라 나와요. */
export function DiaryTurn({ id, query, prev, next, children }: { id: string; /** 옆 일기 주소에 이어 붙일 것 */ query: string; prev: Neighbor; next: Neighbor; children: ReactNode }) {
  const router = useRouter();
  const swipe = useRef<SwipeHandle>(null);
  const [pending, start] = useTransition();
  const waited = useRef(false);

  // 넘어가지 못했으면 원래 일기로 돌아와요
  useEffect(() => {
    if (!pending && waited.current) swipe.current?.reset();
    waited.current = pending;
  }, [pending]);
  useEffect(() => setArriving(null), []);

  const go = (way: 1 | -1) => {
    const to = way === 1 ? next : prev;
    if (!to) return;
    setArriving(to);
    markSiblingMove();
    start(() => router.replace(`/diary/${to.id}${query}`));
  };
  const link = (to: Neighbor, way: 1 | -1) =>
    to ? (
      <Link
        replace
        href={`/diary/${to.id}${query}`}
        aria-label={`${way === 1 ? "다음" : "이전"} 일기, ${to.day}`}
        onNavigate={(e) => {
          e.preventDefault();
          swipe.current?.slide(way);
        }}
        className="flex items-center gap-1 rounded-full px-2 py-2 text-xs font-semibold text-stone-500 active:bg-brand-50"
      >
        {way === -1 && <ChevronLeft className="size-4" />}
        {to.day}
        {way === 1 && <ChevronRight className="size-4" />}
      </Link>
    ) : (
      <span />
    );

  return (
    <MonthSwipe
      ref={swipe}
      month={id}
      canPrev={!!prev}
      canNext={!!next}
      onMove={go}
      sides={{ prev: prev && <DiaryPeekCard peek={prev} />, next: next && <DiaryPeekCard peek={next} /> }}
      className="flex flex-col gap-5"
    >
      {children}
      {(prev || next) && (
        <nav aria-label="다른 일기" className="-my-2 flex items-center justify-between">
          {link(prev, -1)}
          {link(next, 1)}
        </nav>
      )}
    </MonthSwipe>
  );
}
