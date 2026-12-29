/** 월경 달력의 날짜 계산과 목록 (서버·브라우저 둘 다 써요). 날짜는 모두 YYYY-MM-DD예요. */

import type { SharedDay } from "./body.ts";

export type Period = { id?: string; start_on: string; end_on: string | null };
export type CycleSettings = {
  usual_cycle: number | null;
  usual_period: number;
  track_ovulation: boolean;
  share_dates: boolean;
  share_ovulation: boolean;
  share_symptoms: boolean;
  /** 아침·점심·저녁 컨디션 */
  share_body: boolean;
  /** 평소 자는 시간(분) */
  usual_sleep: number;
};
export type CycleLog = {
  day: string;
  flow: number | null;
  pain: number | null;
  symptoms: string[];
  moods: string[];
  memo: string | null;
  updated_at: string;
};
/** 상대에게 보이는 것 (DB의 partner_cycle()이 돌려주는 모양) */
export type SharedCycle = {
  dates: boolean;
  ovulation: boolean;
  symptoms: boolean;
  usual_cycle: number | null;
  usual_period: number | null;
  periods: Period[];
  logs: Pick<CycleLog, "day" | "pain" | "symptoms">[];
  /** 컨디션을 보여 줄 때만 있어요 */
  days: SharedDay[];
};

export const FLOWS = ["적음", "보통", "많음"] as const; // 1~3
export const PAINS = ["없음", "약함", "심함", "매우 심함"] as const; // 0~3
export const SYMPTOMS = ["배", "허리", "머리", "가슴", "붓기", "여드름", "소화불량", "식욕", "피로"] as const;
/** 화면에 보이는 증상 이름. DB에는 위의 짧은 이름으로 저장돼 있어서 그대로 두고 보여 줄 때만 바꿔요. */
const SYMPTOM_NAME: Record<string, string> = { 배: "아랫배 통증", 허리: "허리 통증", 머리: "두통", 가슴: "가슴 통증", 식욕: "식욕 변화" };
export const symptomName = (s: string) => SYMPTOM_NAME[s] ?? s;
export const CYCLE_MOODS = ["평온", "좋음", "예민", "우울", "불안", "무기력"] as const;
export const MEMO_MAX = 500;

const DAY = 86400000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
/** a에서 b까지 며칠 */
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
/** 달력에 있는 진짜 날짜인지 (2월 30일 같은 건 안 돼요) */
export const isDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && addDays(d, 0) === d;
/** 2026-12-09 → 12월 9일 */
export const monthDay = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;

/** 이 간격 안에 다른 시작일이 있으면 같은 월경을 두 번 적은 걸로 봐요 */
export const MIN_GAP = 15;
/** 이보다 길면 중간 기록을 빠뜨린 걸로 보고 평균에 넣지 않아요 */
const MAX_GAP = 60;
/** 배란 예상일은 다음 예정일 14일 전 */
const LUTEAL = 14;
/** 예정일이 이만큼 지나면 더 예측하지 않아요 */
const LOST_AFTER = 14;
const DEFAULT_CYCLE = 28;

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export type Phase = "none" | "period" | "after" | "fertile" | "middle" | "before" | "due" | "lost";
export type Mark = "period" | "expected" | "fertile" | "ovulation";
export type CycleView = {
  cycle: number;
  /** 평균에 쓴 주기 개수. 0이면 적어 준 값이나 28일을 써요 */
  measured: number;
  periodLength: number;
  spread: number;
  last: (Period & { end: string }) | null;
  next: string | null;
  /** 다음 예정일까지. 지났으면 음수 */
  daysLeft: number | null;
  /** 월경 며칠째 */
  periodDay: number | null;
  ovulation: string | null;
  phase: Phase;
  marks: Record<string, Mark>;
};

export function buildCycle(
  input: { periods: Period[]; usual_cycle: number | null; usual_period: number | null; ovulation: boolean },
  today: string,
): CycleView {
  const periods = input.periods.filter((p) => p.start_on <= today).sort((a, b) => (a.start_on < b.start_on ? -1 : 1));

  const gaps = periods
    .slice(1)
    .map((p, i) => daysBetween(periods[i].start_on, p.start_on))
    .filter((g) => g >= MIN_GAP && g <= MAX_GAP)
    .slice(-6);
  const cycle = gaps.length ? Math.round(mean(gaps)) : (input.usual_cycle ?? DEFAULT_CYCLE);
  const sd = gaps.length >= 3 ? Math.sqrt(mean(gaps.map((g) => (g - mean(gaps)) ** 2))) : 3;
  const spread = clamp(Math.ceil(sd), 2, 7);

  const lengths = periods.filter((p) => p.end_on).map((p) => daysBetween(p.start_on, p.end_on!) + 1).slice(-6);
  const periodLength = lengths.length ? Math.round(mean(lengths)) : (input.usual_period ?? 5);

  // 종료일을 안 적었으면 평소 길이만큼으로 봐요 (다음 월경과 겹치지 않게)
  const filled = periods.map((p, i) => {
    let end = p.end_on ?? addDays(p.start_on, periodLength - 1);
    const following = periods[i + 1]?.start_on;
    if (following && end >= following) end = addDays(following, -1);
    return { ...p, end };
  });
  const last = filled.at(-1) ?? null;

  const marks: Record<string, Mark> = {};
  const put = (from: string, to: string, m: Mark) => {
    for (let d = from; d <= to; d = addDays(d, 1)) marks[d] = m;
  };
  // 월경 시작일(start)과 그다음 시작일(next) 사이의 배란 예상일. 주기가 너무 짧으면 어림하지 않아요.
  const ovulationOf = (end: string, next: string) => {
    const o = addDays(next, -LUTEAL);
    return input.ovulation && o > addDays(end, 1) ? o : null;
  };
  const putFertile = (end: string, next: string) => {
    const o = ovulationOf(end, next);
    if (!o) return;
    const from = addDays(o, -5);
    put(from > end ? from : addDays(end, 1), addDays(o, 1), "fertile");
    marks[o] = "ovulation";
  };

  const base = { cycle, measured: gaps.length, periodLength, spread, last, marks };
  if (!last) return { ...base, next: null, daysLeft: null, periodDay: null, ovulation: null, phase: "none" };

  filled.slice(1).forEach((p, i) => {
    const gap = daysBetween(filled[i].start_on, p.start_on);
    if (gap >= MIN_GAP && gap <= MAX_GAP) putFertile(filled[i].end, p.start_on);
  });

  const next = addDays(last.start_on, cycle);
  const daysLeft = daysBetween(today, next);
  const lost = daysLeft < -LOST_AFTER;
  if (!lost) {
    let end = last.end;
    for (let i = 1; i <= 4; i++) {
      const start = addDays(last.start_on, cycle * i);
      putFertile(end, start);
      end = addDays(start, periodLength - 1);
      put(start, end, "expected");
    }
  }
  for (const p of filled) {
    // 오늘 뒤의 날은 아직 예상이에요
    put(p.start_on, p.end < today ? p.end : today, "period");
    if (p.end > today) put(addDays(today, 1), p.end, "expected");
  }

  const periodDay = today <= last.end ? daysBetween(last.start_on, today) + 1 : null;
  const ovulation = lost ? null : ovulationOf(last.end, next);
  const phase: Phase = periodDay
    ? "period"
    : lost
      ? "lost"
      : daysLeft <= 0
        ? "due"
        : daysLeft <= 5
          ? "before"
          : ovulation && today >= addDays(ovulation, -5) && today <= addDays(ovulation, 1)
            ? "fertile"
            : daysBetween(last.end, today) <= 7
              ? "after"
              : "middle";
  return { ...base, next: lost ? null : next, daysLeft, periodDay, ovulation, phase };
}

/** 상대 화면의 "지금은 이런 때예요". 기분을 단정하지 않고, 그런 사람이 많다는 정도로만 써요. */
export const PHASE_TEXT: Record<Exclude<Phase, "none">, { title: string; body: string; care: string[] }> = {
  period: {
    title: "월경 중이에요",
    body: "시작하고 하루 이틀은 아랫배나 허리가 아프고 피로한 사람이 많아요.",
    care: ["배를 따뜻하게 해 줄 핫팩 챙기기", "오래 걷는 일정은 줄이고 쉴 곳 정해 두기", "“뭐 필요한 거 있어?” 하고 먼저 물어보기"],
  },
  after: {
    title: "월경이 끝난 시기예요",
    body: "컨디션이 한결 나아지는 사람이 많아요.",
    care: ["미뤄 둔 산책이나 나들이 데이트 잡기", "요즘 컨디션은 어떤지 안부 묻기"],
  },
  fertile: {
    title: "배란 예상일 즈음이에요",
    body: "컨디션이 좋은 사람도 있고, 아랫배가 불편한 사람도 있어요. 임신 가능성이 높은 시기예요.",
    care: ["오늘 컨디션이 어떤지 물어보기", "불편하다고 하면 쉬어 가기"],
  },
  middle: {
    title: "특별한 변화가 적은 시기예요",
    body: "컨디션이 평소와 비슷한 사람이 많아요.",
    care: ["다음 데이트 같이 정하기", "핫팩이 떨어졌으면 미리 사 두기"],
  },
  before: {
    title: "월경 예정일이 가까워요",
    body: "몸이 붓거나 피로하고, 평소보다 휴식이 더 필요한 사람이 많아요.",
    care: ["핫팩과 좋아하는 간식 미리 준비하기", "많이 걷는 데이트는 며칠 피하기", "피곤해 보이면 일찍 들어가 쉬게 하기"],
  },
  due: {
    title: "월경 예정일 즈음이에요",
    body: "예정일은 며칠씩 달라지는 게 흔해요.",
    care: ["핫팩과 간식 가까이 두기", "날짜보다 컨디션을 먼저 물어보기"],
  },
  lost: {
    title: "새 기록을 기다리고 있어요",
    body: "다음 날짜는 새 기록이 있어야 계산할 수 있어요.",
    care: ["오늘 컨디션이 어떤지 물어보기"],
  },
};

/** 예정일 3일 전과 1일 전에만 알려요 */
export const REMIND_DAYS = [3, 1];

/** 상대에게 보이는 기록으로 계산하기 */
export const viewShared = (s: SharedCycle, today: string) =>
  buildCycle({ periods: s.periods, usual_cycle: s.usual_cycle, usual_period: s.usual_period, ovulation: s.ovulation }, today);

/** 큰 글씨 한 줄: 다음 월경까지 며칠. 상대 화면에는 며칠 늦었는지 쓰지 않아요. */
export function headline(v: CycleView, mine: boolean): { label: string; big: string; sub: string } {
  if (v.periodDay) return { label: "월경", big: `${v.periodDay}일째`, sub: v.next ? `다음 예정일은 ${monthDay(v.next)}쯤이에요` : "" };
  if (v.phase === "none") return { label: "다음 월경까지", big: "기록을 기다려요", sub: mine ? "최근 월경 시작일을 적으면 계산해 드려요" : "아직 적은 날짜가 없어요" };
  if (v.phase === "lost") return { label: "다음 월경", big: "새 기록이 필요해요", sub: mine ? "최근 월경 시작일을 적으면 다시 계산해 드려요" : "새로 적으면 다시 계산돼요" };
  const about = `${monthDay(v.next!)}쯤 · 앞뒤 ${v.spread}일 정도 다를 수 있어요`;
  if (v.daysLeft! > 0) return { label: "다음 월경까지", big: `${v.daysLeft}일`, sub: about };
  if (!mine) return { label: "다음 월경", big: "예정일 즈음", sub: "며칠씩 달라질 수 있어요" };
  return v.daysLeft === 0
    ? { label: "다음 월경", big: "오늘 예정", sub: about }
    : { label: "월경 예정일에서", big: `${-v.daysLeft!}일 지났어요`, sub: "수면이나 스트레스에 따라서도 며칠씩 달라져요. 오래 이어지면 산부인과에서 확인해 보세요." };
}

/** 돌아보기에서 고를 수 있는 기간 */
export const REVIEW_SPANS = [
  { months: 3, days: 91, label: "3개월" },
  { months: 6, days: 182, label: "6개월" },
  { months: 12, days: 365, label: "1년" },
] as const;
/** 월경 시작 전 이만큼을 "월경 전 일주일"로 묶어요 */
const BEFORE_DAYS = 7;

/** 어느 때에 며칠 있었는지 */
export type When = { days: number; period: number; before: number; other: number };
export type CycleReview = {
  /** 최근 것부터. length가 null이면 지금 주기예요. counted가 false면 간격이 너무 길거나 짧아서 평균에서 뺐어요 */
  cycles: { start: string; periodDays: number | null; length: number | null; counted: boolean }[];
  cycle: { mean: number; min: number; max: number; count: number } | null;
  period: { mean: number; min: number; max: number; count: number } | null;
  /** 가장 최근 월경 시작일 (고른 기간보다 앞이어도) */
  lastStart: string | null;
  /** 몸 상태(통증, 증상, 월경량)를 적은 날 */
  loggedDays: number;
  symptoms: (When & { name: string })[];
  /** 심함이나 매우 심함인 날 */
  badPain: When;
  /** PAINS, FLOWS와 같은 순서의 날 수 */
  pains: number[];
  flows: number[];
};

/** 돌아보기: from부터 today까지의 기록을 모아요. 예상 날짜는 쓰지 않고, 적은 것만 세요. */
export function buildReview(
  input: { periods: Period[]; logs: (Pick<CycleLog, "day" | "flow" | "pain" | "symptoms"> & { /** 컨디션을 적은 날 */ body?: boolean })[]; usual_period: number | null },
  from: string,
  today: string,
): CycleReview {
  const periods = input.periods.filter((p) => p.start_on <= today).sort((a, b) => (a.start_on < b.start_on ? -1 : 1));
  const stat = (v: number[]) => (v.length ? { mean: Math.round(mean(v)), min: Math.min(...v), max: Math.max(...v), count: v.length } : null);

  const cycles = periods
    .map((p, i) => {
      const length = i + 1 < periods.length ? daysBetween(p.start_on, periods[i + 1].start_on) : null;
      return {
        start: p.start_on,
        periodDays: p.end_on ? daysBetween(p.start_on, p.end_on) + 1 : null,
        length,
        counted: length !== null && length >= MIN_GAP && length <= MAX_GAP,
      };
    })
    .filter((c) => c.start >= from);

  // 종료일을 안 적은 월경은 달력과 똑같이 평소 길이로 봐요
  const { periodLength } = buildCycle({ periods, usual_cycle: null, usual_period: input.usual_period, ovulation: false }, today);
  const whenOf = (day: string): "period" | "before" | "other" => {
    if (periods.some((p) => p.start_on <= day && day <= (p.end_on ?? addDays(p.start_on, periodLength - 1)))) return "period";
    return periods.some((p) => day < p.start_on && daysBetween(day, p.start_on) <= BEFORE_DAYS) ? "before" : "other";
  };
  const count = (days: string[]): When => {
    const w: When = { days: days.length, period: 0, before: 0, other: 0 };
    for (const d of days) w[whenOf(d)]++;
    return w;
  };

  const logs = input.logs.filter((l) => l.day >= from && l.day <= today && (l.body || l.flow !== null || l.pain !== null || l.symptoms.length > 0));
  return {
    cycles: cycles.reverse(),
    cycle: stat(cycles.flatMap((c) => (c.counted ? [c.length!] : []))),
    period: stat(cycles.flatMap((c) => c.periodDays ?? [])),
    lastStart: periods.at(-1)?.start_on ?? null,
    loggedDays: logs.length,
    symptoms: [...new Set([...SYMPTOMS, ...logs.flatMap((l) => l.symptoms)])].map((s) => ({ name: symptomName(s), ...count(logs.filter((l) => l.symptoms.includes(s)).map((l) => l.day)) }))
      .filter((s) => s.days > 0)
      .sort((a, b) => b.days - a.days),
    badPain: count(logs.filter((l) => (l.pain ?? 0) >= 2).map((l) => l.day)),
    pains: PAINS.map((_, i) => logs.filter((l) => l.pain === i).length),
    flows: FLOWS.map((_, i) => logs.filter((l) => l.flow === i + 1).length),
  };
}
