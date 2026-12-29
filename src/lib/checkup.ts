import { SLOTS, mergeBody, slotsFilled, type BodyDay } from "./body.ts";
import { addDays, daysBetween, symptomName, type CycleLog, type Period } from "./cycle.ts";

/** 진료 때 보여 주기: 지난 진료부터 오늘까지를 지난번과 나란히 세요. 적은 것만 세고 판단하지 않아요. */

export type Visit = { day: string; meds: string | null; asks: string | null };
/** 진료 날을 아직 안 적었을 때 모으는 날 수 (4주) */
export const VISIT_DEFAULT = 28;
/** 한 번에 모으는 가장 긴 기간 */
export const VISIT_LONGEST = 180;
export const SYMPTOMS_SHOWN = 5;

type Range = { from: string; to: string };
/** 이번(지난 진료 날부터 오늘까지)과 지난번. 그 앞 진료를 모르면 이번과 같은 길이로 봐요. visits는 새것부터. */
export function visitRanges(visits: { day: string }[], today: string): { now: Range; before: Range } {
  const last = visits[0]?.day ?? addDays(today, 1 - VISIT_DEFAULT);
  const clamp = (from: string, to: string) => (daysBetween(from, to) >= VISIT_LONGEST ? addDays(to, 1 - VISIT_LONGEST) : from);
  const now = { from: clamp(last, today), to: today };
  const to = addDays(now.from, -1);
  return { now, before: { from: clamp(visits[1]?.day ?? addDays(to, -daysBetween(now.from, today)), to), to } };
}

type Count = { recorded: number; hard: number; overlap: number; sleep: number | null; symptoms: Map<string, number> };
export type VisitSummary = Range & {
  recorded: number;
  /** 많이 힘든 때가 한 번이라도 있던 날, 그 가운데 월경 기간 */
  hard: number;
  /** 적은 월경이 없으면 null */
  overlap: number | null;
  sleep: number | null;
  /** 아침, 점심, 저녁에 조금이라도 힘들었던 날 */
  slots: number[];
  symptoms: { name: string; days: number; before: number }[];
  days: { day: string; period: boolean; body: BodyDay | null }[];
  /** 지난번에 적은 것이 없으면 null */
  before: (Range & Pick<Count, "recorded" | "hard" | "sleep">) | null;
};

export function buildVisit(
  input: { days: BodyDay[]; logs: Pick<CycleLog, "day" | "flow" | "pain" | "symptoms">[]; periods: Period[]; periodLength: number },
  { now, before }: { now: Range; before: Range },
): VisitSummary {
  const inPeriod = (day: string) => input.periods.some((p) => p.start_on <= day && day <= (p.end_on ?? addDays(p.start_on, input.periodLength - 1)));
  const count = ({ from, to }: Range): Count => {
    const within = (d: { day: string }) => d.day >= from && d.day <= to;
    const days = input.days.filter(within);
    const hard = days.filter((d) => SLOTS.some(({ key }) => d[`${key}_body`] === 2));
    const sleep = days.flatMap((d) => d.sleep_min ?? []);
    const symptoms = new Map<string, number>();
    // 하루에 여러 번 있어도 하루로 세요
    for (const l of mergeBody(input.logs, input.days).filter(within)) for (const s of new Set(l.symptoms.map(symptomName))) symptoms.set(s, (symptoms.get(s) ?? 0) + 1);
    return {
      recorded: days.filter(slotsFilled).length,
      hard: hard.length,
      overlap: hard.filter((d) => inPeriod(d.day)).length,
      sleep: sleep.length ? Math.round(sleep.reduce((a, b) => a + b, 0) / sleep.length / 10) * 10 : null,
      symptoms,
    };
  };
  const [a, b] = [count(now), count(before)];
  const byDay = new Map(input.days.map((d) => [d.day, d]));
  const days = Array.from({ length: daysBetween(now.from, now.to) + 1 }, (_, i) => {
    const day = addDays(now.from, i);
    return { day, period: inPeriod(day), body: byDay.get(day) ?? null };
  });
  return {
    ...now,
    recorded: a.recorded,
    hard: a.hard,
    overlap: input.periods.length ? a.overlap : null,
    sleep: a.sleep,
    slots: SLOTS.map(({ key }) => days.filter((d) => (d.body?.[`${key}_body`] ?? 0) > 0).length),
    symptoms: [...a.symptoms].map(([name, n]) => ({ name, days: n, before: b.symptoms.get(name) ?? 0 })).sort((x, y) => y.days - x.days).slice(0, SYMPTOMS_SHOWN),
    days,
    before: b.recorded || b.symptoms.size || b.sleep !== null ? { ...before, recorded: b.recorded, hard: b.hard, sleep: b.sleep } : null,
  };
}
