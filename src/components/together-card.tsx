import Link from "next/link";
import { CalendarHeart, ChevronRight } from "lucide-react";
import { daysTogether, shortDay, upcomingMilestones } from "@/lib/together";
import { Card } from "@/components/ui";

/** 홈: 사귄 지 며칠째인지 + 다음 기념일 */
export function TogetherCard({ since, today }: { since: string | null; today: string }) {
  if (!since) {
    return (
      <Link href="/settings#together" className="block">
        <Card className="flex items-center gap-3 py-4">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-500">
            <CalendarHeart className="size-4" />
          </span>
          <p className="min-w-0 flex-1 text-sm font-semibold text-stone-600">사귄 날을 넣으면 함께한 날을 세어 드려요</p>
          <ChevronRight className="size-5 text-stone-300" />
        </Card>
      </Link>
    );
  }
  const days = daysTogether(since, today);
  const [next] = upcomingMilestones(since, today, 1);
  return (
    <Card className="flex items-center justify-between gap-3 bg-gradient-to-br from-white to-brand-50/60 py-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-stone-400">우리가 함께한 지</p>
        <p className="text-[28px] font-extrabold leading-tight tracking-tight text-brand-500">
          {days > 0 ? `${days.toLocaleString("ko-KR")}일` : "곧 시작"}
          <span className="ml-1 text-xl">💕</span>
        </p>
      </div>
      {next && (
        <div className="shrink-0 text-right">
          {next.dLeft === 0 ? (
            <p className="rounded-full bg-brand-500 px-3 py-1.5 text-sm font-bold text-onbrand">오늘 {next.label} 🎉</p>
          ) : (
            <>
              <p className="text-sm font-bold text-stone-700">
                {next.label} <span className="text-brand-500">D-{next.dLeft}</span>
              </p>
              <p className="text-xs text-stone-400">{shortDay(next.date)}</p>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
