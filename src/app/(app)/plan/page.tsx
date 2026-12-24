import Link from "next/link";
import { Suspense } from "react";
import { getPeople } from "@/lib/data";
import { formatDay, todayKST } from "@/lib/time";
import { cleanItems, dayDate, daysLabel, planRoute } from "@/lib/plan";
import { milestoneList } from "@/lib/together";
import { PlanMonth } from "@/components/plan-calendar";
import { Badge, Card, Empty, LinkButton, Loading, PageHeader } from "@/components/ui";

export default function PlanListPage() {
  return (
    <>
      <PageHeader subtitle="데이트도 여행도" title="우리 일정" />
      <Suspense fallback={<Loading />}>
        <Plans />
      </Suspense>
    </>
  );
}

async function Plans() {
  const { supabase } = await getPeople();
  const [{ data, error }, { data: together }] = await Promise.all([
    supabase.from("plans").select("id, title, start_on, days, items").order("created_at", { ascending: false }).limit(200),
    supabase.from("profiles").select("together_since").not("together_since", "is", null).limit(1),
  ]);
  const today = todayKST();
  const plans = (data ?? []).map((p) => ({ ...p, items: cleanItems(p.items), past: !!p.start_on && dayDate(p.start_on, p.days) < today }));
  const since = (together?.[0]?.together_since as string | undefined) ?? null;
  const milestones = since ? milestoneList(since, today, 1000, 1000).map(({ label, date }) => ({ label, date })) : [];
  const byDate = (a: string | null, b: string | null) => (a ?? "9999").localeCompare(b ?? "9999");
  const groups = [
    { title: "", items: plans.filter((p) => !p.past).sort((a, b) => byDate(a.start_on, b.start_on)) },
    { title: "지난 일정", items: plans.filter((p) => p.past).sort((a, b) => byDate(b.start_on, a.start_on)) },
  ].filter((g) => g.items.length > 0);
  const add = (
    <LinkButton href="/plan/new" className="self-start">
      + 일정 만들기
    </LinkButton>
  );
  return (
    <>
      {error ? (
        <Empty emoji="🌙" title="일정을 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      ) : plans.length === 0 ? (
        <Empty emoji="🗓" title="아직 일정이 없어요" desc="적어 둔 글을 붙여넣으면 시간별로 나눠지고, 위시에 담은 곳을 골라 넣을 수도 있어요." action={add} />
      ) : (
        <>
          {add}
          <PlanMonth today={today} plans={plans.flatMap((p) => (p.start_on ? [{ id: p.id, title: p.title, start_on: p.start_on, days: p.days }] : []))} milestones={milestones} />
        </>
      )}
      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-3">
          {g.title && <h2 className="px-1 text-sm font-bold text-stone-500">{g.title}</h2>}
          <ul className="flex flex-col gap-3">
            {g.items.map((p) => (
              <li key={p.id}>
                <Link href={`/plan/${p.id}`} className="block transition active:scale-[0.99]">
                  <Card className="flex flex-col gap-1.5">
                    <div className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 text-[16px] font-bold text-stone-900">{p.title}</p>
                      <Badge>{daysLabel(p.days)}</Badge>
                    </div>
                    <p className="text-xs font-semibold text-stone-500">{p.start_on ? formatDay(p.start_on) : "날짜 미정"}</p>
                    {p.items.length > 0 && <p className="line-clamp-2 text-sm leading-6 text-stone-500">{planRoute(p.items)}</p>}
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
