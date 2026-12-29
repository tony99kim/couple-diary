import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { formatDay, formatMonth, monthRange, parseMonth, prayerDay } from "@/lib/time";
import { MonthPages } from "@/components/month-nav";
import { Card, Empty, Loading, PageHeader, cx } from "@/components/ui";
import { HeartButton } from "@/components/heart-button";

export default function PrayerPage(props: PageProps<"/prayer">) {
  return (
    <>
      <PageHeader subtitle="하루를 마무리하는 한 줄" title="우리의 기도 🙏" />
      <Suspense fallback={<Loading />}>
        <PrayerList {...props} />
      </Suspense>
    </>
  );
}

async function PrayerList({ searchParams }: PageProps<"/prayer">) {
  const { m } = await searchParams;
  const { user, me, partner, supabase } = await getPeople();
  const today = prayerDay();
  const month = parseMonth(m, today.slice(0, 7));
  const { first, next } = monthRange(month);
  const [{ data }, { count: allCount }] = await Promise.all([
    supabase
      .from("prayers")
      .select("id, author_id, content, for_date")
      .gte("for_date", first)
      .lt("for_date", next)
      .order("for_date", { ascending: false }),
    supabase.from("prayers").select("id", { count: "exact", head: true }),
  ]);

  type P = { id: string; content: string };
  const byDay = new Map<string, { mine?: P; theirs?: P }>();
  for (const p of data ?? []) {
    const d = byDay.get(p.for_date) ?? {};
    if (p.author_id === user.id) d.mine = p;
    else d.theirs = p;
    byDay.set(p.for_date, d);
  }
  const ids = (data ?? []).map((p) => p.id);
  const { data: reactions } = ids.length
    ? await supabase.from("reactions").select("target_id, user_id").eq("target_type", "prayer").in("target_id", ids)
    : { data: [] as { target_id: string; user_id: string }[] };
  const liked = (pid: string, byMe: boolean) => !!reactions?.some((r) => r.target_id === pid && (r.user_id === user.id) === byMe);
  const days = [...byDay.entries()];
  const total = data?.length ?? 0;

  const nav = { month, cur: today.slice(0, 7), href: (mo: string) => (mo === today.slice(0, 7) ? "/prayer" : `/prayer?m=${mo}`) };
  if (days.length === 0) {
    return (
      <MonthPages {...nav}>
        <Empty emoji="🕊️" title={`${formatMonth(month)}엔 기도가 없어요`} desc="홈에서 오늘의 기도 한 줄을 보내 보세요." />
      </MonthPages>
    );
  }

  const me_ = displayName(me);
  const them = displayName(partner);

  return (
    <MonthPages {...nav} className="flex flex-col gap-5">
      <p className="-mt-2 px-1 text-sm text-stone-500">
        이 달 {total}개 · 지금까지 {allCount ?? total}개의 기도를 나눴어요.
      </p>
      <ol className="relative flex flex-col gap-4 border-l-2 border-dashed border-brand-200 pl-5">
        {days.map(([day, p]) => (
          <li key={day} className="relative">
            <span className={cx("absolute -left-[27px] top-5 size-3 rounded-full ring-4 ring-background", day === today ? "bg-brand-500" : "bg-brand-200")} />
            <Card className="p-4">
              <p className="mb-3 text-xs font-bold text-stone-400">{day === today ? "오늘" : formatDay(day)}</p>
              <div className="flex flex-col gap-2">
                {/* 지난 날은 쓴 기도만 보여 줘요 (빈 칸까지 나오면 목록이 너무 길어져요) */}
                {(p.mine || day === today) && (
                  <Bubble from={`${me_} → ${them}`} text={p.mine?.content} mine>
                    {p.mine && liked(p.mine.id, false) && <span className="text-[11px] font-semibold text-brand-500">♥ {them}</span>}
                  </Bubble>
                )}
                {partner && (p.theirs || day === today) && (
                  <Bubble from={`${them} → ${me_}`} text={p.theirs?.content}>
                    {p.theirs && <HeartButton type="prayer" id={p.theirs.id} size="sm" mine={liked(p.theirs.id, true)} theirs={false} />}
                  </Bubble>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </MonthPages>
  );
}

function Bubble({ from, text, mine, children }: { from: string; text?: string; mine?: boolean; children?: React.ReactNode }) {
  return (
    <div className={cx("flex items-start gap-2 rounded-2xl px-4 py-3", mine ? "bg-stone-50" : "bg-amber-50/70")}>
      <div className="min-w-0 flex-1">
        <p className={cx("text-[11px] font-semibold", mine ? "text-stone-400" : "text-amber-600")}>{from}</p>
        <p className={cx("mt-0.5 whitespace-pre-wrap text-[15px] leading-6", text ? "text-stone-800" : "text-stone-400")}>{text ?? "아직 없어요"}</p>
      </div>
      {children}
    </div>
  );
}
