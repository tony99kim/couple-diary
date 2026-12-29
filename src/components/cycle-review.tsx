import type { ReactNode } from "react";
import { Card, cx } from "@/components/ui";
import { FLOWS, PAINS, daysBetween, monthDay, type CycleReview, type When } from "@/lib/cycle";

type Stat = CycleReview["cycle"];
const range = (s: NonNullable<Stat>) => (s.count === 1 ? "아직 한 번만 센 값이에요" : s.min === s.max ? `${s.count}번 모두 ${s.min}일` : `${s.min}~${s.max}일 사이`);
const WHEN = [
  { key: "period", label: "월경 중", at: "월경 중에", cls: "bg-brand-500" },
  { key: "before", label: "월경 전 일주일", at: "월경 전 일주일에", cls: "bg-brand-300" },
  { key: "other", label: "그 밖의 날", at: "그 밖에", cls: "bg-stone-300" },
] as const;

/** 돌아보기 내용. 병원에서 그대로 보여 줄 수 있게, 적은 것만 세고 판단하는 말은 쓰지 않아요. */
export function CycleReviewView({ review: r, from, today, body }: { review: CycleReview; from: string; today: string; /** 아침·점심·저녁 컨디션 */ body?: ReactNode }) {
  // 지난해 날짜에는 연도를 붙여요
  const date = (d: string) => (d.slice(0, 4) !== today.slice(0, 4) ? `${d.slice(0, 4)}년 ` : "") + monthDay(d);
  const longest = Math.max(35, ...r.cycles.map((c) => c.length ?? daysBetween(c.start, today) + 1));
  const skipped = r.cycles.some((c) => c.length !== null && !c.counted);

  return (
    <>
      <Card>
        <h2 className="text-[15px] font-bold text-stone-800">한눈에 보기</h2>
        <p className="mt-0.5 text-xs leading-5 text-stone-500">
          {date(from)} ~ {date(today)}
        </p>
        <dl className="mt-2 divide-y divide-brand-100">
          <Fact label="마지막 월경 시작일" value={r.lastStart ? date(r.lastStart) : "기록 없음"} />
          <Fact label="평균 주기" value={r.cycle ? `${r.cycle.mean}일` : "아직 몰라요"} sub={r.cycle ? range(r.cycle) : skipped ? "간격이 너무 길어서 세지 않았어요" : "시작일을 두 번 이상 적으면 나와요"} />
          <Fact label="평균 월경 기간" value={r.period ? `${r.period.mean}일` : "아직 몰라요"} sub={r.period ? range(r.period) : "종료일을 적으면 나와요"} />
          <Fact label="통증이 심했던 날" value={r.pains.some(Boolean) ? `${r.badPain.days}일` : "기록 없음"} sub={r.badPain.days ? whenText(r.badPain) : undefined} />
        </dl>
      </Card>

      {body}

      {r.symptoms.length > 0 && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">자주 겪은 증상</h2>
          <p className="mt-0.5 break-keep text-xs leading-5 text-stone-500">통증이나 컨디션을 적은 {r.loggedDays}일 가운데 며칠 있었는지 세었어요.</p>
          <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-stone-500">
            {WHEN.map((w) => (
              <span key={w.key} className="flex items-center gap-1.5 whitespace-nowrap">
                <span className={cx("size-3 rounded-full", w.cls)} /> {w.label}
              </span>
            ))}
          </div>
          <ul className="mt-4 flex flex-col gap-4">
            {r.symptoms.map((s) => (
              <li key={s.name}>
                <p className="flex items-baseline justify-between gap-2 text-[15px] font-semibold text-stone-800">
                  {s.name} <span className="shrink-0">{s.days}일</span>
                </p>
                <span aria-hidden className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-stone-100">
                  {WHEN.map((w) => s[w.key] > 0 && <span key={w.key} className={w.cls} style={{ width: `${(s[w.key] / r.loggedDays) * 100}%` }} />)}
                </span>
                <p className="mt-1 break-keep text-xs leading-5 text-stone-500">{whenText(s)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {r.cycles.length > 0 && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">주기마다 보기</h2>
          <p className="mt-0.5 break-keep text-xs leading-5 text-stone-500">막대 전체가 한 주기이고, 진한 부분이 월경 기간이에요.</p>
          <ul className="mt-3 flex flex-col gap-3.5">
            {r.cycles.map((c) => {
              const length = c.length ?? daysBetween(c.start, today) + 1;
              return (
                <li key={c.start}>
                  <p className="flex items-baseline justify-between gap-2 text-sm text-stone-600">
                    <span className="font-semibold text-stone-800">{date(c.start)} 시작</span>
                    <span className="shrink-0">{c.length === null ? `지금 ${length}일째` : `${length}일`}</span>
                  </p>
                  <span aria-hidden className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-brand-100" style={{ width: `${(length / longest) * 100}%` }}>
                    {c.periodDays && <span className="block h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, (c.periodDays / length) * 100)}%` }} />}
                  </span>
                  <p className="mt-1 break-keep text-xs leading-5 text-stone-500">
                    {[c.periodDays ? `월경 ${c.periodDays}일` : "종료일을 안 적었어요", c.length !== null && !c.counted && "평균에는 넣지 않았어요"].filter(Boolean).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
          {skipped && <p className="mt-3 break-keep text-xs leading-5 text-stone-500">간격이 60일보다 길면 중간 기록이 빠졌을 수 있어서 평균에서 뺐어요. 빠진 날짜는 챙김 달력의 ‘지난 기록’에서 적을 수 있어요.</p>}
        </Card>
      )}

      {(r.pains.some(Boolean) || r.flows.some(Boolean)) && (
        <Card>
          <h2 className="mb-3 text-[15px] font-bold text-stone-800">통증과 월경량</h2>
          <Counts label="통증" names={PAINS} counts={r.pains} />
          <Counts label="월경량" names={FLOWS} counts={r.flows} />
        </Card>
      )}

      <p className="break-keep px-2 text-xs leading-5 text-stone-500">
        이 화면은 나만 볼 수 있어요. 병원에서는 이대로 보여 주면 돼요. 기분과 메모는 넣지 않았어요. 내가 적은 것을 센 값이라 진단은 아니에요.
      </p>
    </>
  );
}

const whenText = (w: When) =>
  WHEN.filter((x) => w[x.key] > 0)
    .map((x) => `${x.at} ${w[x.key]}일`)
    .join(" · ");

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-3">
      <dt className="shrink-0 text-sm text-stone-600">{label}</dt>
      <dd className="text-right">
        <span className="block text-[17px] font-bold text-stone-900">{value}</span>
        {sub && <span className="block break-keep text-xs leading-5 text-stone-500">{sub}</span>}
      </dd>
    </div>
  );
}

function Counts({ label, names, counts }: { label: string; names: readonly string[]; counts: number[] }) {
  if (!counts.some(Boolean)) return null;
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs font-semibold text-stone-500">{label}</p>
      <ul className="flex gap-1.5">
        {names.map((n, i) => (
          <li key={n} className="min-w-0 flex-1 rounded-2xl bg-brand-50 px-1 py-2 text-center">
            <span className="block whitespace-nowrap text-xs text-stone-600">{n}</span>
            <span className="block text-[15px] font-bold text-stone-800">{counts[i]}일</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
