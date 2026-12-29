"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { MonthPick } from "@/components/month-pick";
import { MonthSwipe } from "@/components/month-swipe";
import { cx } from "@/components/ui";
import { shiftMonth } from "@/lib/time";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** 그 달의 날짜를 일요일부터 한 주씩. 다른 달 자리는 null이에요. */
export function monthWeeks(month: string): (string | null)[][] {
  const last = new Date(Date.parse(`${shiftMonth(month, 1)}-01T00:00:00Z`) - 86400000).getUTCDate();
  const lead = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  return Array.from({ length: Math.ceil((lead + last) / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const n = w * 7 + i - lead + 1;
      return n >= 1 && n <= last ? `${month}-${String(n).padStart(2, "0")}` : null;
    }),
  );
}

/** 달력의 틀: 달 넘기기(화살표, 밀기, 달 고르기)와 요일. 날짜 칸은 쓰는 곳에서 그려요. */
export function MonthCalendar({ today, month, max, onMonth, children }: { today: string; month: string; /** 여기까지만 넘길 수 있어요 */ max?: string; onMonth: (month: string) => void; children: ReactNode }) {
  const cur = today.slice(0, 7);
  const arrow = "flex size-10 items-center justify-center rounded-full text-stone-500 active:bg-brand-50 disabled:opacity-30";
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="이전 달" onClick={() => onMonth(shiftMonth(month, -1))} className={arrow}>
          <ChevronLeft className="size-5" />
        </button>
        <div className="flex items-center gap-2">
          <h2 aria-live="polite">
            <MonthPick month={month} cur={cur} max={max} onPick={onMonth} />
          </h2>
          {month !== cur && (
            <button type="button" onClick={() => onMonth(cur)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-600">
              <Undo2 className="size-3" strokeWidth={2.5} /> 이번 달로
            </button>
          )}
        </div>
        <button type="button" aria-label="다음 달" disabled={!!max && month >= max} onClick={() => onMonth(shiftMonth(month, 1))} className={arrow}>
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEK.map((w, i) => (
          <span key={w} className={cx("pb-2 text-[11px] font-semibold", i === 0 ? "text-brand-500" : "text-stone-500")}>
            {w}
          </span>
        ))}
      </div>
      <MonthSwipe month={month} canNext={!max || month < max} onMove={(way) => onMonth(shiftMonth(month, way))}>
        {children}
      </MonthSwipe>
    </div>
  );
}
