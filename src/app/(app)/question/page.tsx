import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { formatDay, formatMonth, monthRange, parseMonth, todayKST } from "@/lib/time";
import { questionFor } from "@/lib/questions";
import { ChevronDown } from "lucide-react";
import { AnswerBox } from "@/components/answer-box";
import { MonthPages } from "@/components/month-nav";
import { Card, Empty, Loading, PageHeader, cx } from "@/components/ui";

export default function QuestionPage(props: PageProps<"/question">) {
  return (
    <>
      <PageHeader subtitle="둘이 답하면 열리는" title="지난 질문 💭" />
      <Suspense fallback={<Loading />}>
        <List {...props} />
      </Suspense>
    </>
  );
}

// 앱을 쓰기 시작한 날. 이 전 날짜는 보여 주지 않아요.
const FIRST_DAY = "2026-12-09";

async function List({ searchParams }: PageProps<"/question">) {
  const { m } = await searchParams;
  const { user, partner, supabase } = await getPeople();
  const month = parseMonth(m);
  const { first, next } = monthRange(month);
  const today = todayKST();
  const { data } = await supabase
    .from("answers")
    .select("question_date, user_id, content")
    .gte("question_date", first)
    .lt("question_date", next);

  const byDay = new Map<string, { mine?: string; theirs?: string }>();
  for (const a of data ?? []) {
    const d = byDay.get(a.question_date) ?? {};
    if (a.user_id === user.id) d.mine = a.content;
    else d.theirs = a.content;
    byDay.set(a.question_date, d);
  }

  // 그 달의 날짜를 최신순으로: 오늘(또는 그 달 마지막 날)부터 앱 시작일(또는 1일)까지
  const days: string[] = [];
  const from = first > FIRST_DAY ? first : FIRST_DAY;
  for (let t = Date.parse(`${first}T00:00:00Z`); ; t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (d >= next || d > today) break;
    if (d >= from) days.unshift(d);
  }
  // 앱 시작 전이라도 답이 있으면 보여 줘요
  for (const d of byDay.keys()) if (!days.includes(d)) days.push(d);
  days.sort().reverse();

  const nav = { month, href: (mo: string) => (mo === today.slice(0, 7) ? "/question" : `/question?m=${mo}`) };
  if (days.length === 0) {
    return (
      <MonthPages {...nav}>
        <Empty emoji="💭" title={`${formatMonth(month)}엔 질문이 없어요`} desc="다른 달을 넘겨 보세요." />
      </MonthPages>
    );
  }

  const them = displayName(partner);
  const answeredCount = days.filter((d) => byDay.get(d)?.mine).length;
  return (
    <MonthPages {...nav} className="flex flex-col gap-5">
      <p className="-mt-2 px-1 text-sm text-stone-500">
        이 달 {days.length}개 질문 중 {answeredCount}개에 답했어요. 지난 질문에도 답할 수 있어요.
      </p>
      <ul className="flex flex-col gap-3">
        {days.map((day) => {
          const a = byDay.get(day) ?? {};
          // 안 답한 지난 질문은 한 줄로 접어 둬요
          if (day !== today && !a.mine) {
            return (
              <li key={day}>
                <Card className="!p-0">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-stone-400">{formatDay(day)}</span>
                        <span className="mt-1 block font-bold text-stone-900">Q. {questionFor(day)}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-0.5 text-xs font-bold text-brand-600">
                        <span className="group-open:hidden">답하기</span>
                        <ChevronDown className="size-4 transition group-open:rotate-180" />
                      </span>
                    </summary>
                    <div className="flex flex-col gap-2 px-4 pb-4">
                      <AnswerBox day={day} content={null} tone="stone" submitLabel="답하기" />
                      {partner && <p className="px-1 text-xs text-stone-400">답하면 {them}의 답도 보여요.</p>}
                    </div>
                  </details>
                </Card>
              </li>
            );
          }
          return (
            <li key={day}>
              <Card className="p-4">
                <p className="text-xs font-bold text-stone-400">{day === today ? "오늘" : formatDay(day)}</p>
                <p className="mb-3 mt-1 font-bold text-stone-900">Q. {questionFor(day)}</p>
                <div className="flex flex-col gap-2">
                  <AnswerBox key={a.mine ?? ""} day={day} content={a.mine ?? null} tone="stone" submitLabel="답하기" />
                  {partner && a.mine && <Answer who={them} text={a.theirs} />}
                  {partner && !a.mine && <p className="px-1 text-xs text-stone-400">답하면 {them}의 답도 보여요.</p>}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </MonthPages>
  );
}

function Answer({ who, text }: { who: string; text?: string }) {
  return (
    <div className="rounded-2xl bg-brand-50 px-4 py-3">
      <p className="text-[11px] font-semibold text-brand-500">{who}</p>
      <p className={cx("mt-0.5 whitespace-pre-wrap text-[15px] leading-6", text ? "text-stone-800" : "text-stone-400")}>{text ?? "아직 답하지 않았어요"}</p>
    </div>
  );
}
