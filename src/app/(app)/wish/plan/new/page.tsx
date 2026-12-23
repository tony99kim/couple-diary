import { Suspense } from "react";
import { getPeople } from "@/lib/data";
import { PLAN_MAX } from "@/lib/plan";
import { PlanAdd } from "@/components/plan-add";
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
  const { user, supabase } = await getPeople();
  const { data } = typeof wish === "string" ? await supabase.from("wishes").select("id, title, trip").eq("id", wish).maybeSingle() : { data: null };
  return <PlanAdd userId={user.id} wish={data && { id: data.id, title: data.title.slice(0, PLAN_MAX.title), trip: !!data.trip }} />;
}
