import Link from "next/link";
import { CalendarHeart, ChevronDown, ChevronRight } from "lucide-react";
import { josa } from "@/lib/josa";
import type { SpecialDay } from "@/lib/special";
import { daysTogether, milestoneList, shortDay, upcomingMilestones, type Milestone } from "@/lib/together";
import { DdayTabs } from "@/components/dday-tabs";
import { Card, cx } from "@/components/ui";

/** 홈: 사귄 지 며칠째인지 + 다음 기념일 */
export function TogetherCard({
  since,
  today,
  days: specialDays,
  noBirthday,
}: {
  since: string | null;
  today: string;
  /** 다가오는 생일과 특별한 날 */
  days: SpecialDay[];
  /** 아직 생일을 안 넣은 사람 */
  noBirthday: { me: boolean; partnerName: string | null };
}) {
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
  const list = milestoneList(since, today);
  // 누르면 D-day 계산기처럼 기념일 목록이 펼쳐져요
  return (
    <Card className="bg-gradient-to-br from-white to-brand-50/60 py-4">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-stone-400">우리가 함께한 지</p>
            <p className="text-[28px] font-extrabold leading-tight tracking-tight text-brand-500">
              {days > 0 ? `${days.toLocaleString("ko-KR")}일` : "곧 시작"}
              <span className="ml-1 text-xl">💕</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-right">
            {next &&
              (next.dLeft === 0 ? (
                <p className="rounded-full bg-brand-500 px-3 py-1.5 text-sm font-bold text-onbrand">오늘 {next.label} 🎉</p>
              ) : (
                <div>
                  <p className="text-sm font-bold text-stone-700">
                    {next.label} <span className="text-brand-500">D-{next.dLeft}</span>
                  </p>
                  <p className="text-xs text-stone-400">{shortDay(next.date)}</p>
                </div>
              ))}
            <ChevronDown className="size-4 text-stone-300 transition group-open:rotate-180" />
          </div>
        </summary>
        <div className="mt-3 border-t border-brand-100 pt-3">
          <DdayTabs
            tabs={[
              { label: "우리 기념일", body: <DdayList list={list} year={today.slice(0, 4)} /> },
              {
                label: "생일·특별한 날",
                body: (
                  <>
                    <DdayList list={specialDays} />
                    {noBirthday.me && (
                      <Link href="/settings" className="mt-1 flex items-center justify-between rounded-2xl px-3 py-2 text-xs font-semibold text-brand-500">
                        내 생일을 넣으면 여기에 같이 보여요 <ChevronRight className="size-4" />
                      </Link>
                    )}
                    {noBirthday.partnerName && (
                      <p className="mt-1 break-keep px-3 py-2 text-xs text-stone-500">{josa(noBirthday.partnerName, "이/가")} 설정에서 생일을 넣으면 여기에 같이 보여요</p>
                    )}
                  </>
                ),
              },
            ]}
          />
        </div>
      </details>
    </Card>
  );
}

/** year를 주면 그해가 아닌 날에는 연도도 적어요. 1년 안의 날만 있는 목록은 이름이 잘리지 않게 안 적어요 */
function DdayList({ list, year }: { list: (Milestone & Partial<SpecialDay>)[]; year?: string }) {
  return (
    <ul className="flex flex-col gap-1">
      {list.map((m) => (
        <li
          key={`${m.label} ${m.date}`}
          className={cx(
            "flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-sm",
            (m.dLeft === 0 || m.birthday) && "bg-brand-50",
            m.dLeft < 0 && "opacity-50",
          )}
        >
          <span className="min-w-0 truncate font-bold text-stone-700">
            {m.emoji && <span className="mr-1.5">{m.emoji}</span>}
            {m.label}
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="text-xs text-stone-400">
              {year && m.date.slice(0, 4) !== year && `${m.date.slice(0, 4)}년 `}
              {shortDay(m.date)}
            </span>
            <span className={cx("w-14 text-right font-bold", m.dLeft > 0 ? "text-brand-500" : "text-stone-500")}>
              {m.dLeft === 0 ? "오늘 🎉" : m.dLeft > 0 ? `D-${m.dLeft}` : "지났어요"}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
