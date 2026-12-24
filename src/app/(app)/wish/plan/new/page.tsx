import { Suspense } from "react";
import { displayName, getPeople } from "@/lib/data";
import { PLAN_MAX, planPeople } from "@/lib/plan";
import { PlanAdd } from "@/components/plan-add";
import type { PickWish } from "@/components/plan-wishes";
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
  const { wish } = await searchParams;
  const { user, me, partner, supabase } = await getPeople();
  const [{ data }, { data: wishes }] = await Promise.all([
    typeof wish === "string" ? supabase.from("wishes").select("id, title, trip").eq("id", wish).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("wishes").select("id, kind, title, url, area").in("kind", ["place", "food"]).eq("done", false).order("created_at", { ascending: false }).limit(300),
  ]);
  return <PlanAdd key={data?.id ?? "new"} userId={user.id} people={planPeople([me, ...(partner ? [partner] : [])].map((p) => ({ id: p.id, name: displayName(p) })))} wish={data && { id: data.id, title: data.title.slice(0, PLAN_MAX.title), trip: !!data.trip }} wishes={(wishes ?? []) as PickWish[]} />;
}
