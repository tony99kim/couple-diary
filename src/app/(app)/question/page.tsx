import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { formatDay, todayKST } from "@/lib/time";
import { questionFor } from "@/lib/questions";
import { Card, Empty, Loading, PageHeader, cx } from "@/components/ui";

export default function QuestionPage() {
  return (
    <>
      <PageHeader subtitle="둘이 답하면 열리는" title="지난 질문 💭" />
      <Suspense fallback={<Loading />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  const { user, partner, supabase } = await getPeople();
  const { data } = await supabase.from("answers").select("question_date, user_id, content").order("question_date", { ascending: false }).limit(200);
  const byDay = new Map<string, { mine?: string; theirs?: string }>();
  for (const a of data ?? []) {
    const d = byDay.get(a.question_date) ?? {};
    if (a.user_id === user.id) d.mine = a.content;
    else d.theirs = a.content;
    byDay.set(a.question_date, d);
  }
  if (byDay.size === 0) return <Empty emoji="💭" title="아직 답한 질문이 없어요" desc="홈에서 오늘의 질문에 답해 보세요." />;
  const today = todayKST();
  const them = displayName(partner);
  return (
    <ul className="flex flex-col gap-3">
      {[...byDay.entries()].map(([day, a]) => (
        <li key={day}>
          <Card className="p-4">
            <p className="text-xs font-bold text-stone-400">{day === today ? "오늘" : formatDay(day)}</p>
            <p className="mb-3 mt-1 font-bold text-stone-900">Q. {questionFor(day)}</p>
            <div className="flex flex-col gap-2">
              <Answer who="나" text={a.mine} />
              {partner && <Answer who={them} text={a.theirs} partner />}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function Answer({ who, text, partner }: { who: string; text?: string; partner?: boolean }) {
  return (
    <div className={cx("rounded-2xl px-4 py-3", partner ? "bg-brand-50" : "bg-stone-50")}>
      <p className={cx("text-[11px] font-semibold", partner ? "text-brand-500" : "text-stone-400")}>{who}</p>
      <p className={cx("mt-0.5 whitespace-pre-wrap text-[15px] leading-6", text ? "text-stone-800" : "text-stone-300")}>{text ?? "답하지 않았어요"}</p>
    </div>
  );
}
