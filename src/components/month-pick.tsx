"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { NoteSheet } from "@/components/note-sheet";
import { cx } from "@/components/ui";
import { formatMonth } from "@/lib/time";

type Props = {
  month: string;
  /** 이번 달 */
  cur: string;
  /** 여기까지만 갈 수 있어요 */
  max?: string;
  onPick: (month: string) => void;
};

/** 달 이름. 누르면 연도와 달을 골라 바로 가요. */
export function MonthPick({ month, cur, max, onPick }: Props) {
  const [year, setYear] = useState<number | null>(null);
  const arrow = "flex size-10 items-center justify-center rounded-full text-stone-500 active:bg-brand-50 disabled:opacity-30";
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setYear(Number(month.slice(0, 4)))}
        className="-my-1 inline-flex h-10 items-center gap-0.5 whitespace-nowrap rounded-full px-2 text-[15px] font-bold text-stone-800 active:bg-brand-50"
      >
        {formatMonth(month)}
        <ChevronDown className="size-4 text-stone-400" />
      </button>
      {year !== null && (
        <NoteSheet title="어느 달로 갈까요?" onClose={() => setYear(null)}>
          <div className="flex items-center justify-between">
            <button type="button" aria-label="이전 해" onClick={() => setYear(year - 1)} className={arrow}>
              <ChevronLeft className="size-5" />
            </button>
            <p aria-live="polite" className="text-lg font-bold text-stone-800">
              {year}년
            </p>
            <button type="button" aria-label="다음 해" disabled={!!max && `${year + 1}-01` > max} onClick={() => setYear(year + 1)} className={arrow}>
              <ChevronRight className="size-5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).map((m, i) => (
              <button
                key={m}
                type="button"
                disabled={!!max && m > max}
                aria-pressed={m === month}
                aria-label={formatMonth(m) + (m === cur ? ", 이번 달" : "")}
                onClick={() => {
                  setYear(null);
                  if (m !== month) onPick(m);
                }}
                className={cx(
                  "h-12 rounded-2xl text-[15px] font-semibold transition enabled:active:scale-95 disabled:opacity-30",
                  m === month ? "bg-brand-500 text-onbrand" : m === cur ? "bg-brand-50 text-brand-600 ring-1 ring-brand-300" : "bg-stone-50 text-stone-700",
                )}
              >
                {i + 1}월
              </button>
            ))}
          </div>
        </NoteSheet>
      )}
    </>
  );
}

/** 주소로 달을 넘기는 화면용. 서버에서 함수를 넘길 수 없어서 달 자리에 0000-00을 넣은 주소를 받아요. */
export function MonthPickLink({ month, cur, pattern, curHref }: { month: string; cur: string; pattern: string; curHref: string }) {
  const router = useRouter();
  return <MonthPick month={month} cur={cur} max={cur} onPick={(m) => router.push(m === cur ? curHref : pattern.replace("0000-00", m), { scroll: false })} />;
}
