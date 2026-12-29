import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Empty, Loading, PageHeader } from "@/components/ui";
import { VisitNotes } from "@/components/checkup-notes";
import { VisitSummaryView } from "@/components/checkup-summary";
import { BODY_COLUMNS, type BodyDay } from "@/lib/body";
import { VISIT_CONSENT_FROM } from "@/lib/consent";
import { buildCycle, type CycleLog, type Period } from "@/lib/cycle";
import { getPeople } from "@/lib/data";
import { todayKST } from "@/lib/time";
import { buildVisit, visitRanges, type Visit } from "@/lib/checkup";

export default function VisitPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

/** 진료 때 보여 주기. 내 기록만 읽고, 기분과 메모는 아예 읽지 않아요. 상대 화면에는 없어요. */
async function Content() {
  const { user, me, supabase } = await getPeople();
  if (me.gender !== "f") redirect("/cycle");
  const today = todayKST();
  const [settings, rows, consent] = await Promise.all([
    supabase.from("cycle_settings").select("usual_period").eq("user_id", user.id).maybeSingle(),
    supabase.from("cycle_visits").select("day, meds, asks").eq("user_id", user.id).order("day", { ascending: false, nullsFirst: true }).limit(60),
    supabase.from("consents").select("version").eq("kind", "cycle").is("withdrawn_at", null).gte("version", VISIT_CONSENT_FROM).limit(1),
  ]);
  const visits = (rows.data ?? []).filter((v) => v.day) as Visit[];
  const next = rows.data?.find((v) => !v.day);
  const ranges = visitRanges(visits, today);
  const since = ranges.before.from;
  const [periods, logs, days] = await Promise.all([
    supabase.from("cycle_periods").select("start_on, end_on").eq("user_id", user.id).order("start_on", { ascending: false }).limit(500),
    supabase.from("cycle_logs").select("day, flow, pain, symptoms").eq("user_id", user.id).gte("day", since).limit(500),
    supabase.from("cycle_days").select(BODY_COLUMNS).eq("user_id", user.id).gte("day", since).limit(500),
  ]);
  if (settings.error || rows.error || consent.error || periods.error || logs.error || days.error) {
    return (
      <>
        <PageHeader title="진료 때 보여 주기" />
        <Empty emoji="🌙" title="기록을 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      </>
    );
  }
  if (!settings.data) redirect("/cycle");
  // 종료일을 안 적은 월경은 달력과 똑같이 평소 길이로 봐요
  const { periodLength } = buildCycle({ periods: periods.data as Period[], usual_cycle: null, usual_period: settings.data.usual_period, ovulation: false }, today);
  const summary = buildVisit({ days: days.data as unknown as BodyDay[], logs: logs.data as Pick<CycleLog, "day" | "flow" | "pain" | "symptoms">[], periods: periods.data as Period[], periodLength }, ranges);
  const agreed = consent.data.length > 0;
  return (
    <>
      <PageHeader title="진료 때 보여 주기" />
      <VisitSummaryView summary={summary} last={visits[0]?.day ?? null} today={today} agreed={agreed} />
      <VisitNotes next={{ meds: next?.meds ?? "", asks: next?.asks ?? "" }} hasNext={!!next} visits={visits} today={today} agreed={agreed} />
      <p className="px-3 text-center text-xs leading-5 text-stone-500">나만 볼 수 있어요. 적은 것을 센 값이라 진단은 아니에요.</p>
    </>
  );
}
