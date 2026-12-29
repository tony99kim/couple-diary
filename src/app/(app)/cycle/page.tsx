import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { todayKST } from "@/lib/time";
import { BODY_COLUMNS, bodyNow, type BodyDay } from "@/lib/body";
import { BODY_CONSENT_FROM } from "@/lib/consent";
import type { CycleLog, CycleSettings, Period, SharedCycle } from "@/lib/cycle";
import { CycleMine } from "@/components/cycle-mine";
import { CyclePartner } from "@/components/cycle-partner";
import { CycleStart } from "@/components/cycle-start";
import { GenderPicker } from "@/components/gender-picker";
import { Card, Empty, Loading, PageHeader } from "@/components/ui";
import { Segments } from "@/components/segments";

export default function CyclePage(props: PageProps<"/cycle">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/cycle">) {
  const [{ user, me, partner, supabase }, { who }] = await Promise.all([getPeople(), searchParams]);
  const [settings, periods, logs, days, shared, consent] = await Promise.all([
    supabase.from("cycle_settings").select("usual_cycle, usual_period, track_ovulation, share_dates, share_ovulation, share_symptoms, share_body, usual_sleep").eq("user_id", user.id).maybeSingle(),
    supabase.from("cycle_periods").select("id, start_on, end_on").eq("user_id", user.id).order("start_on", { ascending: false }).limit(500),
    supabase.from("cycle_logs").select("day, flow, pain, symptoms, moods, memo, updated_at").eq("user_id", user.id).order("day", { ascending: false }).limit(1000),
    supabase.from("cycle_days").select(BODY_COLUMNS).eq("user_id", user.id).order("day", { ascending: false }).limit(1000),
    supabase.rpc("partner_cycle"),
    supabase.from("consents").select("version").eq("kind", "cycle").is("withdrawn_at", null),
  ]);
  if (settings.error || periods.error || logs.error || days.error || shared.error) {
    return (
      <>
        <PageHeader title="챙김 달력" />
        <Empty emoji="🌙" title="달력을 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      </>
    );
  }
  const today = todayKST();
  const partnerName = displayName(partner);
  const mine = settings.data as CycleSettings | null;
  // 남자를 고른 사람은 보기만 해요. 전에 잘못 켠 기록이 있어도 상대에게 보여 주지 않아요.
  const theirs = partner?.gender === "m" ? null : (shared.data as SharedCycle | null);
  if (me.gender === null) {
    return (
      <>
        <PageHeader title="챙김 달력" />
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">성별을 골라 주세요</h2>
          <p className="mb-3 mt-0.5 break-keep text-xs leading-5 text-stone-500">여자는 기록하는 화면, 남자는 {partnerName}의 달력을 보는 화면이 나와요. 설정에서 바꿀 수 있어요.</p>
          <GenderPicker value={null} />
        </Card>
      </>
    );
  }
  if (me.gender === "m") {
    return (
      <>
        <PageHeader title={`${partnerName} 챙김 달력`} />
        {theirs ? (
          <CyclePartner shared={theirs} today={today} name={partnerName} />
        ) : (
          <Empty emoji="🌷" title="아직 볼 수 있는 날짜가 없어요" desc={`${josa(partnerName, "이/가")} 자기 휴대폰에서 챙김 달력을 켜고 보여 주기로 하면, 다음 월경 예정일과 챙길 것이 여기에 나와요.`} />
        )}
      </>
    );
  }
  // 둘 다 기록하면 내 달력부터 보여요
  const showMine = who !== "partner" || !theirs;

  return (
    <>
      <PageHeader title={showMine ? "내 챙김 달력" : `${partnerName} 챙김 달력`} />
      {theirs && (
        <Segments
          items={[
            { href: "/cycle?who=me", label: "나", active: showMine },
            { href: "/cycle?who=partner", label: partnerName, active: !showMine },
          ]}
        />
      )}
      {!showMine && theirs ? (
        <CyclePartner shared={theirs} today={today} name={partnerName} />
      ) : mine ? (
        <CycleMine settings={mine} periods={periods.data as (Period & { id: string })[]} logs={logs.data as CycleLog[]}
          days={days.data as unknown as BodyDay[]}
          now={bodyNow()}
          today={today}
          partnerName={partnerName}
          agreed={!!consent.error || !!consent.data.length}
          bodyAgreed={!!consent.data?.some((c) => c.version >= BODY_CONSENT_FROM)}
        />
      ) : (
        <CycleStart today={today} partnerName={partnerName} />
      )}
    </>
  );
}
