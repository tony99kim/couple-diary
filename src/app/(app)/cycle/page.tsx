import { Suspense } from "react";
import { getPeople, displayName, isCycleViewer } from "@/lib/data";
import { josa } from "@/lib/josa";
import { todayKST } from "@/lib/time";
import type { CycleLog, CycleSettings, Period, SharedCycle } from "@/lib/cycle";
import { CycleMine } from "@/components/cycle-mine";
import { CyclePartner } from "@/components/cycle-partner";
import { CycleStart } from "@/components/cycle-start";
import { RefreshOnFocus } from "@/components/refresh-on-focus";
import { Empty, Loading, PageHeader, Segments } from "@/components/ui";

export default function CyclePage(props: PageProps<"/cycle">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/cycle">) {
  const [{ user, partner, supabase }, { who }] = await Promise.all([getPeople(), searchParams]);
  const [viewer, settings, periods, logs, shared] = await Promise.all([
    isCycleViewer(),
    supabase.from("cycle_settings").select("usual_cycle, usual_period, track_ovulation, share_dates, share_ovulation, share_symptoms").eq("user_id", user.id).maybeSingle(),
    supabase.from("cycle_periods").select("id, start_on, end_on").eq("user_id", user.id).order("start_on", { ascending: false }).limit(500),
    supabase.from("cycle_logs").select("day, flow, pain, symptoms, moods, memo, updated_at").eq("user_id", user.id).order("day", { ascending: false }).limit(1000),
    supabase.rpc("partner_cycle"),
  ]);
  if (settings.error || periods.error || logs.error || shared.error) {
    return (
      <>
        <PageHeader title="생리 달력" />
        <Empty emoji="🌙" title="달력을 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      </>
    );
  }
  const today = todayKST();
  const partnerName = displayName(partner);
  const mine = settings.data as CycleSettings | null;
  const theirs = shared.data as SharedCycle | null;
  if (viewer) {
    return (
      <>
        <RefreshOnFocus />
        <PageHeader title={`${partnerName} 달력`} />
        {theirs ? (
          <CyclePartner shared={theirs} today={today} name={partnerName} />
        ) : (
          <Empty emoji="🌷" title="아직 볼 수 있는 날짜가 없어요" desc={`${josa(partnerName, "이/가")} 자기 휴대폰에서 달력을 켜고 보여 주기로 하면, 다음 생리일과 챙길 것이 여기에 나와요.`} />
        )}
      </>
    );
  }
  // 상대가 공개했으면 상대 달력부터, 내 기록도 켰으면 내 달력부터 보여요
  const showMine = who === "me" || (who !== "partner" && !!mine) || !theirs;

  return (
    <>
      <RefreshOnFocus />
      <PageHeader title={showMine ? "내 달력" : `${partnerName} 달력`} />
      {mine && theirs && (
        <Segments
          items={[
            { href: "/cycle?who=me", label: "내 달력", active: showMine },
            { href: "/cycle?who=partner", label: `${partnerName} 달력`, active: !showMine },
          ]}
        />
      )}
      {!showMine && theirs ? (
        <CyclePartner shared={theirs} today={today} name={partnerName} />
      ) : mine ? (
        <CycleMine settings={mine} periods={periods.data as (Period & { id: string })[]} logs={logs.data as CycleLog[]} today={today} partnerName={partnerName} />
      ) : (
        <CycleStart today={today} partnerName={partnerName} />
      )}
    </>
  );
}
