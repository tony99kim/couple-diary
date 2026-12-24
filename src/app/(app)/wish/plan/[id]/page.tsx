import { notFound } from "next/navigation";
import { Suspense } from "react";
import { displayName, getPeople } from "@/lib/data";
import { cleanItems, planPeople } from "@/lib/plan";
import { deletePlan } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PlanBoard } from "@/components/plan-board";
import type { PickWish } from "@/components/plan-wishes";
import { Loading } from "@/components/ui";

export default function PlanPage(props: PageProps<"/wish/plan/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail {...props} />
    </Suspense>
  );
}

async function Detail({ params }: PageProps<"/wish/plan/[id]">) {
  const { id } = await params;
  const { me, partner, supabase } = await getPeople();
  const [{ data, error }, { data: wishes }] = await Promise.all([
    supabase.from("plans").select("id, title, start_on, days, wish_id, items, updated_at").eq("id", id).maybeSingle(),
    supabase.from("wishes").select("id, kind, title, url, area").in("kind", ["place", "food"]).eq("done", false).order("created_at", { ascending: false }).limit(300),
  ]);
  // 22P02: 주소가 이상한 경우. 연결 문제면 "없는 화면" 대신 다시 시도하는 화면을 보여 줘요.
  if (error && error.code !== "22P02") throw new Error("일정을 불러오지 못했어요.");
  if (!data) notFound();
  const items = cleanItems(data.items);
  const people = planPeople([me, ...(partner ? [partner] : [])].map((p) => ({ id: p.id, name: displayName(p) })), items);
  return (
    <>
      <PlanBoard key={data.id} plan={{ ...data, items }} people={people} wishes={(wishes ?? []) as PickWish[]} />
      <form action={deletePlan} className="flex justify-center">
        <input type="hidden" name="id" value={data.id} />
        <ConfirmDelete label="이 일정표 삭제" confirmLabel="정말 삭제할까요?" className="px-4 py-2 text-sm text-stone-500" />
      </form>
    </>
  );
}
