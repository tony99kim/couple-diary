import { Suspense } from "react";
import { displayName, getPeople } from "@/lib/data";
import { PLAN_MAX, isDate, planPeople } from "@/lib/plan";
import { PlanAdd } from "@/components/plan-add";
import type { PlanDates } from "@/components/plan-calendar";
import type { PickWish } from "@/components/plan-wishes";
import { todayKST } from "@/lib/time";
import { Loading, PageHeader } from "@/components/ui";

export default function NewPlanPage(props: PageProps<"/wish/plan/new">) {
  return (
    <>
      <PageHeader subtitle="데이트도 여행도" title="일정 만들기" />
      <Suspense fallback={<Loading />}>
        <NewPlan {...props} />
      </Suspense>
    </>
  );
}

async function NewPlan({ searchParams }: PageProps<"/wish/plan/new">) {
  const { wish, date } = await searchParams;
  const { user, me, partner, supabase } = await getPeople();
  const [{ data }, { data: wishes }, { data: plans }] = await Promise.all([
    typeof wish === "string" ? supabase.from("wishes").select("id, title, trip").eq("id", wish).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("wishes").select("id, kind, title, url, area").in("kind", ["place", "food"]).eq("done", false).order("created_at", { ascending: false }).limit(300),
    supabase.from("plans").select("id, title, start_on, days").not("start_on", "is", null).order("start_on", { ascending: false }).limit(200),
  ]);
  const on = isDate(date) ? date : "";
  return (
    <PlanAdd
      key={`${data?.id ?? "new"}:${on}`}
      userId={user.id}
      people={planPeople([me, ...(partner ? [partner] : [])].map((p) => ({ id: p.id, name: displayName(p) })))}
      wish={data && { id: data.id, title: data.title.slice(0, PLAN_MAX.title), trip: !!data.trip }}
      wishes={(wishes ?? []) as PickWish[]}
      today={todayKST()}
      on={on}
      plans={(plans ?? []) as PlanDates[]}
    />
  );
}
