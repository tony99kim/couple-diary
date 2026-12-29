import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CycleReviewView } from "@/components/cycle-review";
import { Segments } from "@/components/segments";
import { Empty, LinkButton, Loading, PageHeader } from "@/components/ui";
import { REVIEW_SPANS, addDays, buildReview, type CycleLog, type Period } from "@/lib/cycle";
import { getPeople } from "@/lib/data";
import { todayKST } from "@/lib/time";

export default function CycleReviewPage(props: PageProps<"/cycle/review">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

/** 내 기록만 읽어요. 상대 화면에는 이 화면도, 여기로 오는 버튼도 없어요. */
async function Content({ searchParams }: PageProps<"/cycle/review">) {
  const [{ user, me, supabase }, { m }] = await Promise.all([getPeople(), searchParams]);
  if (me.gender !== "f") redirect("/cycle");
  const span = REVIEW_SPANS.find((s) => String(s.months) === m) ?? REVIEW_SPANS[1];
  const today = todayKST();
  const from = addDays(today, -span.days);
  // 기분과 메모는 다른 사람에게 보여 줘도 괜찮게 아예 읽지 않아요
  const [settings, periods, logs] = await Promise.all([
    supabase.from("cycle_settings").select("usual_period").eq("user_id", user.id).maybeSingle(),
    supabase.from("cycle_periods").select("start_on, end_on").eq("user_id", user.id).order("start_on", { ascending: false }).limit(500),
    supabase.from("cycle_logs").select("day, flow, pain, symptoms").eq("user_id", user.id).gte("day", from).order("day", { ascending: false }).limit(500),
  ]);
  if (settings.error || periods.error || logs.error) {
    return (
      <>
        <PageHeader title="돌아보기" />
        <Empty emoji="🌙" title="기록을 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      </>
    );
  }
  if (!settings.data) redirect("/cycle");
  const review = buildReview(
    { periods: periods.data as Period[], logs: logs.data as Pick<CycleLog, "day" | "flow" | "pain" | "symptoms">[], usual_period: settings.data.usual_period },
    from,
    today,
  );
  return (
    <>
      <PageHeader title="돌아보기" />
      <Segments items={REVIEW_SPANS.map((s) => ({ href: `/cycle/review?m=${s.months}`, label: `최근 ${s.label}`, active: s === span }))} />
      {review.cycles.length || review.loggedDays ? (
        <CycleReviewView review={review} from={from} today={today} />
      ) : (
        <Empty
          emoji="🌷"
          title={`최근 ${span.label} 동안 적은 기록이 없어요`}
          desc="월경 날짜와 몸 상태를 적으면 여기에 모여요."
          action={<LinkButton href="/cycle">기록하러 가기</LinkButton>}
        />
      )}
    </>
  );
}
