"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MonthSwipe } from "@/components/month-swipe";
import { cx } from "@/components/ui";

/** 주소로 달을 넘기는 화면(일기, 기도, 질문, 마음)의 본문. 새 달을 불러오는 동안은 흐리게 보여요. */
export function MonthSwipeLink({ month, prev, next, className, children }: { month: string; prev: string; next: string | null; className?: string; children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <MonthSwipe
      month={month}
      canNext={!!next}
      className={cx(className, "transition-opacity", pending && "opacity-50")}
      onMove={(way) => {
        const href = way === 1 ? next : prev;
        if (href) start(() => router.push(href, { scroll: false }));
      }}
    >
      {children}
    </MonthSwipe>
  );
}
