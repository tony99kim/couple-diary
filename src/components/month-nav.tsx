import Link from "next/link";
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { MonthPickLink } from "@/components/month-pick";
import { MonthSwipeLink } from "@/components/month-swipe-link";
import { shiftMonth, todayKST } from "@/lib/time";
import { cx } from "@/components/ui";

type Props = { month: string; href: (month: string) => string; /** 이번 달 */ cur?: string };

/** 달 이동 바와 그 달의 내용. 내용을 옆으로 밀어도 달이 넘어가요. */
export function MonthPages({ className, children, ...nav }: Props & { className?: string; children: ReactNode }) {
  const { month, href, cur = todayKST().slice(0, 7) } = nav;
  const next = shiftMonth(month, 1);
  return (
    <>
      <MonthNav {...nav} />
      <MonthSwipeLink month={month} prev={href(shiftMonth(month, -1))} next={next <= cur ? href(next) : null} className={className}>
        {children}
      </MonthSwipeLink>
    </>
  );
}

/** ‹ 2026년 12월 › 이동 바. href(month)로 각 달의 주소를 만들어요. */
function MonthNav({ month, href, cur = todayKST().slice(0, 7) }: Props) {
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
        <MonthPickLink month={month} cur={cur} pattern={href("0000-00")} curHref={href(cur)} />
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
