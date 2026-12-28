import Link from "next/link";
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { formatMonth, shiftMonth, todayKST } from "@/lib/time";
import { cx } from "@/components/ui";

/** ‹ 2026년 12월 › 이동 바. href(month)로 각 달의 주소를 만들어요. */
export function MonthNav({ month, href, cur = todayKST().slice(0, 7) }: { month: string; href: (month: string) => string; /** 이번 달 */ cur?: string }) {
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const canNext = next <= cur;
  const arrow = "flex size-10 items-center justify-center rounded-full text-stone-500 active:bg-brand-50";
  return (
    <nav aria-label="월 이동" className="flex items-center justify-between rounded-full bg-white/90 p-1 shadow-soft ring-1 ring-brand-100/60">
      <Link href={href(prev)} aria-label="이전 달" className={arrow}>
        <ChevronLeft className="size-5" />
      </Link>
      <div className="flex items-center gap-2">
        <span className="text-[15px] font-bold text-stone-800">{formatMonth(month)}</span>
        {month !== cur && (
          <Link href={href(cur)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-600">
            <Undo2 className="size-3" strokeWidth={2.5} /> 이번 달로
          </Link>
        )}
      </div>
      {canNext ? (
        <Link href={href(next)} aria-label="다음 달" className={arrow}>
          <ChevronRight className="size-5" />
        </Link>
      ) : (
        <span className={cx(arrow, "opacity-30")}>
          <ChevronRight className="size-5" />
        </span>
      )}
    </nav>
  );
}
