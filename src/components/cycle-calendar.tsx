"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { Card, cx } from "@/components/ui";
import { monthDay, type Mark } from "@/lib/cycle";
import { formatMonth, shiftMonth } from "@/lib/time";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const LOOK: Record<Mark, { cls: string; label: string }> = {
  period: { cls: "bg-brand-500 text-onbrand", label: "월경" },
  expected: { cls: "bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-300", label: "월경 예정" },
  fertile: { cls: "bg-mint-100 text-mint-700", label: "가임기" },
  ovulation: { cls: "bg-mint-600 text-onmint", label: "배란 예상" },
};

/** 월경 달력 한 달. 예상도 보여야 해서 세 달 뒤까지 넘길 수 있어요. */
export function CycleCalendar({
  today,
  marks,
  dots,
  dotLabel,
  ovulation,
  dates = true,
  onDay,
}: {
  today: string;
  marks: Record<string, Mark>;
  /** 기록이 있는 날 */
  dots: Set<string>;
  dotLabel: string;
  ovulation: boolean;
  dates?: boolean;
  /** 날짜를 누를 수 있는지는 canOpen이 정해요 */
  onDay: { open: (day: string) => void; canOpen: (day: string) => boolean };
}) {
  const cur = today.slice(0, 7);
  const [month, setMonth] = useState(cur);
  const max = shiftMonth(cur, 3);
  const lastDay = new Date(Date.parse(`${shiftMonth(month, 1)}-01T00:00:00Z`) - 86400000).getUTCDate();
  const lead = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const arrow = "flex size-10 items-center justify-center rounded-full text-stone-500 active:bg-brand-50 disabled:opacity-30";
  const shown: Mark[] = dates ? (ovulation ? ["period", "expected", "fertile", "ovulation"] : ["period", "expected"]) : [];

  return (
    <Card className="px-3">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="이전 달" onClick={() => setMonth(shiftMonth(month, -1))} className={arrow}>
          <ChevronLeft className="size-5" />
        </button>
        <div className="flex items-center gap-2">
          <h2 aria-live="polite" className="text-[15px] font-bold text-stone-800">
            {formatMonth(month)}
          </h2>
          {month !== cur && (
            <button type="button" onClick={() => setMonth(cur)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-600">
              <Undo2 className="size-3" strokeWidth={2.5} /> 이번 달로
            </button>
          )}
        </div>
        <button type="button" aria-label="다음 달" disabled={month >= max} onClick={() => setMonth(shiftMonth(month, 1))} className={arrow}>
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEK.map((w, i) => (
          <span key={w} className={cx("pb-1 text-[11px] font-semibold", i === 0 ? "text-brand-500" : "text-stone-500")}>
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {Array.from({ length: lastDay }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, "0")}`;
          const mark = marks[d];
          const label = [monthDay(d), d === today && "오늘", mark && LOOK[mark].label, dots.has(d) && dotLabel].filter(Boolean).join(", ");
          return (
            <button
              key={d}
              type="button"
              disabled={!onDay.canOpen(d)}
              onClick={() => onDay.open(d)}
              aria-label={label}
              className="flex justify-center py-0.5 transition enabled:active:scale-90"
            >
              <span
                className={cx(
                  "relative flex size-10 items-center justify-center rounded-full text-sm font-semibold",
                  mark ? LOOK[mark].cls : "text-stone-700",
                  d === today && "outline-2 outline-offset-1 outline-stone-700",
                )}
              >
                {i + 1}
                {dots.has(d) && <span className="absolute bottom-1 size-1 rounded-full bg-current" />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-x-3.5 gap-y-1.5 text-xs text-stone-500">
        {shown.map((m) => (
          <span key={m} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className={cx("size-3 rounded-full", LOOK[m].cls)} /> {LOOK[m].label}
          </span>
        ))}
        {dots.size > 0 && (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="size-1.5 rounded-full bg-stone-500" /> {dotLabel}
          </span>
        )}
      </div>
    </Card>
  );
}

/** 두 화면에 똑같이 넣는 안내 */
export function OvulationNote() {
  return <p className="break-keep px-2 text-xs leading-5 text-stone-500">배란 예상일과 가임기는 날짜로 어림한 값이에요. 실제와 며칠씩 다를 수 있어서 피임에 쓰면 안 돼요.</p>;
}
