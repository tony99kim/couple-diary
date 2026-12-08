import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { formatDay, todayKST } from "@/lib/time";
import { Card, Empty, Loading, PageHeader, cx } from "@/components/ui";

export default function PrayerPage() {
  return (
    <>
      <PageHeader subtitle="하루를 마무리하는 한 줄" title="우리의 기도 🙏" />
      <Suspense fallback={<Loading />}>
        <PrayerList />
      </Suspense>
    </>
  );
}

async function PrayerList() {
  const { user, me, partner, supabase } = await getPeople();
  const { data } = await supabase
    .from("prayers")
    .select("author_id, content, for_date")
    .order("for_date", { ascending: false })
    .limit(120);

  const byDay = new Map<string, { mine?: string; theirs?: string }>();
  for (const p of data ?? []) {
    const d = byDay.get(p.for_date) ?? {};
    if (p.author_id === user.id) d.mine = p.content;
    else d.theirs = p.content;
    byDay.set(p.for_date, d);
  }
  const days = [...byDay.entries()];
  const total = data?.length ?? 0;
  const today = todayKST();

  if (days.length === 0) {
    return <Empty emoji="🕊️" title="아직 기도가 없어요" desc="홈에서 오늘의 기도 한 줄을 보내 보세요." />;
  }

  const me_ = displayName(me);
  const them = displayName(partner);

  return (
    <>
      <p className="-mt-2 text-sm text-stone-500">지금까지 {total}개의 기도를 나눴어요.</p>
      <ol className="relative flex flex-col gap-4 border-l-2 border-dashed border-brand-200 pl-5">
        {days.map(([day, p]) => (
          <li key={day} className="relative">
            <span className={cx("absolute -left-[27px] top-5 size-3 rounded-full ring-4 ring-background", day === today ? "bg-brand-500" : "bg-brand-200")} />
            <Card className="p-4">
              <p className="mb-3 text-xs font-bold text-stone-400">{day === today ? "오늘" : formatDay(day)}</p>
              <div className="flex flex-col gap-2">
                <Bubble from={`${me_} → ${them}`} text={p.mine} mine />
                {partner && <Bubble from={`${them} → ${me_}`} text={p.theirs} />}
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </>
  );
}

function Bubble({ from, text, mine }: { from: string; text?: string; mine?: boolean }) {
  return (
    <div className={cx("rounded-2xl px-4 py-3", mine ? "bg-stone-50" : "bg-amber-50/70")}>
      <p className={cx("text-[11px] font-semibold", mine ? "text-stone-400" : "text-amber-600")}>{from}</p>
      <p className={cx("mt-0.5 text-[15px] leading-6", text ? "text-stone-800" : "text-stone-300")}>{text ?? "이 날은 기도가 없어요"}</p>
    </div>
  );
}
