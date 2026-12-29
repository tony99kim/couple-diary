import { addDays, symptomName, type CycleLog, type Period } from "./cycle.ts";
import { prayerDay } from "./time.ts";

/**
 * 컨디션 기록: 챙김 달력 안에서 아침·점심·저녁의 몸, 속, 심장, 증상과 하루에 한 번 적는 잠, 물 같은 것 (서버·브라우저 둘 다 써요).
 * DB에는 하루에 한 줄(cycle_days)이고, 때마다의 칸은 am_·noon_·pm_으로 시작해요.
 * 앱이 권하는 양을 정하거나, 무엇 때문이라고 단정하는 말은 쓰지 않아요.
 */

export const SLOTS = [
  { key: "am", label: "아침", emoji: "🌅" },
  { key: "noon", label: "점심", emoji: "🌤️" },
  { key: "pm", label: "저녁", emoji: "🌙" },
] as const;
export type SlotKey = (typeof SLOTS)[number]["key"];

type Choice = { emoji: string; label: string };
export const BODY: Choice[] = [
  { emoji: "🙂", label: "괜찮아요" },
  { emoji: "😕", label: "조금 힘들어요" },
  { emoji: "😣", label: "많이 힘들어요" },
];
export const BELLY: Choice[] = [
  { emoji: "😋", label: "소화 잘돼요" },
  { emoji: "😌", label: "배불러요" },
  { emoji: "😮‍💨", label: "더부룩해요" },
  { emoji: "🍽️", label: "안 먹었어요" },
];
export const HEART: Choice[] = [
  { emoji: "🤍", label: "편안해요" },
  { emoji: "💓", label: "조금 두근" },
  { emoji: "💗", label: "많이 두근" },
];
const BLOATED = 2;

/** 바로 보이는 증상과 "더 보기"에 있는 증상. 소화와 두근거림은 위에서 따로 물어봐서 없어요. DB에 저장되는 이름이라 바꾸지 마세요 (보여 줄 때만 symptomName). */
export const SYMPTOMS_FIRST = ["어지러움", "피로", "머리"] as const;
export const SYMPTOMS_MORE = ["배", "허리", "가슴", "붓기", "여드름", "식욕", "메스꺼움", "식은땀", "손발 차가움", "손발 저림", "숨참", "멍함"] as const;
export const BODY_SYMPTOMS: readonly string[] = [...SYMPTOMS_FIRST, ...SYMPTOMS_MORE];

/** 하루에 한 번 적는 것. 0~2로 저장해요. */
export const FACTORS = [
  { key: "water", emoji: "💧", label: "물", names: ["적게", "보통", "많이"] },
  { key: "caffeine", emoji: "☕", label: "카페인", names: ["안 마심", "한 잔", "두 잔 이상"] },
  { key: "stress", emoji: "💭", label: "스트레스", names: ["적음", "보통", "많음"] },
  { key: "heat", emoji: "☀️", label: "더위", names: ["괜찮음", "조금", "많이"] },
] as const;
export type FactorKey = (typeof FACTORS)[number]["key"];
/** 그날 한 일. DB에 이름 그대로 저장돼요. 여기에 없는 것은 직접 더할 수 있어요. */
export const DID = [
  { emoji: "💼", label: "일" },
  { emoji: "👋", label: "약속" },
  { emoji: "💕", label: "데이트" },
  { emoji: "🧺", label: "집안일" },
  { emoji: "🏃", label: "운동" },
  { emoji: "🚶", label: "외출" },
  { emoji: "🛋️", label: "푹 쉬기" },
] as const;
/** 직접 더한 이름의 글자 수, 하루에 고를 수 있는 수 */
export const DID_LENGTH = 12;
export const DID_MAX = 20;
export const cleanDid = (name: string) => name.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, DID_LENGTH).trim();
/** 하루가 얼마나 빡빡했는지 (busy 0~2) */
export const BUSY: Choice[] = [
  { emoji: "🍃", label: "여유로웠어요" },
  { emoji: "🙂", label: "보통" },
  { emoji: "🌀", label: "빡빡했어요" },
];
export const SLEEP_MAX = 24 * 60;
export const SLEEP_STEP = 10;
export const USUAL_SLEEP = 7 * 60;

export type Slot = { body: number | null; belly: number | null; heart: number | null; symptoms: string[] };
type SlotColumns = { [K in SlotKey as `${K}_body` | `${K}_belly` | `${K}_heart`]: number | null } & { [K in SlotKey as `${K}_symptoms`]: string[] };
export type SharedDay = { day: string } & SlotColumns;
export type BodyDay = SharedDay & { sleep_min: number | null; did: string[]; busy: number | null } & Record<FactorKey, number | null>;
/** 바꾼 칸만 보내요. 다른 기기에서 적은 다른 칸을 덮어쓰지 않게. */
export type BodyPatch = Partial<Omit<BodyDay, "day">>;

export const BODY_COLUMNS =
  "day, am_body, am_belly, am_heart, am_symptoms, noon_body, noon_belly, noon_heart, noon_symptoms, pm_body, pm_belly, pm_heart, pm_symptoms, sleep_min, water, caffeine, stress, heat, did, busy";

export const emptyDay = (day: string): BodyDay => ({
  day,
  am_body: null, am_belly: null, am_heart: null, am_symptoms: [],
  noon_body: null, noon_belly: null, noon_heart: null, noon_symptoms: [],
  pm_body: null, pm_belly: null, pm_heart: null, pm_symptoms: [],
  sleep_min: null, water: null, caffeine: null, stress: null, heat: null, did: [], busy: null,
});

export const slotOf = (d: SharedDay, k: SlotKey): Slot => ({ body: d[`${k}_body`], belly: d[`${k}_belly`], heart: d[`${k}_heart`], symptoms: d[`${k}_symptoms`] });
export const slotPatch = (k: SlotKey, s: Partial<Slot>): BodyPatch => Object.fromEntries(Object.entries(s).map(([field, v]) => [`${k}_${field}`, v]));
export const slotFilled = (s: Slot) => s.body !== null || s.belly !== null || s.heart !== null || s.symptoms.length > 0;
export const slotsFilled = (d: SharedDay) => SLOTS.some(({ key }) => slotFilled(slotOf(d, key)));
export const factorsFilled = (d: BodyDay) => d.sleep_min !== null || d.did.length > 0 || d.busy !== null || FACTORS.some((f) => d[f.key] !== null);
/** "다 괜찮아요" */
export const ALL_FINE: Slot = { body: 0, belly: 0, heart: 0, symptoms: [] };

/** 많이 힘들어요 · 더부룩해요 · 어지러움 */
export const slotText = (s: Slot) =>
  [s.body !== null && BODY[s.body].label, s.belly !== null && BELLY[s.belly].label, s.heart !== null && `심장 ${HEART[s.heart].label}`, ...s.symptoms.map(symptomName)].filter(Boolean).join(" · ");

/** 접어 둔 칸에 보이는 짧은 글. 괜찮은 것은 빼고, 다 괜찮으면 "괜찮아요"만 */
export const slotShort = (s: Slot) => slotText({ ...s, body: s.body === 0 && ((s.belly ?? 0) > 0 || (s.heart ?? 0) > 0 || s.symptoms.length > 0) ? null : s.body, belly: s.belly || null, heart: s.heart || null }) || slotText(s);

/** 420 → 7시간, 390 → 6시간 30분 */
export const sleepText = (min: number) => [Math.floor(min / 60) > 0 && `${Math.floor(min / 60)}시간`, min % 60 > 0 && `${min % 60}분`].filter(Boolean).join(" ") || "0시간";

export const factorText = (d: BodyDay) =>
  [d.sleep_min !== null && `수면 ${sleepText(d.sleep_min)}`, ...d.did, d.busy !== null && BUSY[d.busy].label, ...FACTORS.map((f) => d[f.key] !== null && `${f.label} ${f.names[d[f.key]!]}`)].filter(Boolean).join(" · ");

/** 지금 적을 때. 새벽 4시까지는 전날 저녁이에요 (기도와 똑같이). */
export function bodyNow(now = new Date()): { day: string; slot: SlotKey } {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "numeric", hourCycle: "h23" }).format(now));
  return { day: prayerDay(now), slot: hour >= 4 && hour < 11 ? "am" : hour >= 11 && hour < 17 ? "noon" : "pm" };
}

/** 보낸 값에서 정해진 칸과 값만 남겨요. 이상한 값이 하나라도 있으면 null */
export function cleanPatch(patch: unknown): BodyPatch | null {
  if (!patch || typeof patch !== "object") return null;
  const max: Record<string, number> = { sleep_min: SLEEP_MAX, busy: BUSY.length - 1 };
  for (const f of FACTORS) max[f.key] = f.names.length - 1;
  for (const { key } of SLOTS) Object.assign(max, { [`${key}_body`]: BODY.length - 1, [`${key}_belly`]: BELLY.length - 1, [`${key}_heart`]: HEART.length - 1 });
  const out: Record<string, number | null | string[]> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (SLOTS.some(({ key }) => k === `${key}_symptoms`) && Array.isArray(v)) out[k] = BODY_SYMPTOMS.filter((s) => v.includes(s));
    else if (k === "did" && Array.isArray(v) && v.every((s) => typeof s === "string")) out[k] = [...new Set(v.map(cleanDid).filter(Boolean))].slice(0, DID_MAX);
    else if (Object.hasOwn(max, k) && (v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max[k]))) out[k] = v as number | null;
    else return null;
  }
  return Object.keys(out).length ? (out as BodyPatch) : null;
}

/** 고를 수 있는 "한 일". 같은 요일에 자주 누른 것부터, 다음은 요즘 자주 누른 것부터 (직접 더한 것도).
 * 그날 누른 것은 세지 않아요. 누르는 동안 자리가 바뀌지 않게. */
export function didOptions(days: { day: string; did: string[] }[], day: string): string[] {
  const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
  const from = addDays(day, -DID_WINDOW);
  const score = new Map<string, number>(DID.map((d) => [d.label, 0]));
  // 한 번이라도 같은 요일에 누른 것이 늘 앞에 오게 크게 세요
  for (const d of days) if (d.day !== day && d.day >= from) for (const n of d.did) score.set(n, (score.get(n) ?? 0) + (weekday(d.day) === weekday(day) ? 1000 : 1));
  return [...score].sort((a, b) => b[1] - a[1]).map(([n]) => n).slice(0, DID_MAX);
}
export const DID_WINDOW = 90;

// ── 돌아보기 ──

/** 화면에 보이는 증상 이름. 더부룩함과 두근거림은 속과 심장 칸에서 와요. */
const BLOAT = "더부룩함";
const POUND = "두근거림";
const slotSymptoms = (s: Slot) => [...(s.belly === BLOATED ? [BLOAT] : []), ...((s.heart ?? 0) > 0 ? [POUND] : []), ...s.symptoms];
export const REVIEW_SYMPTOMS: readonly string[] = [BLOAT, POUND, ...BODY_SYMPTOMS];

/** 하루 기록(cycle_logs)에 그날 컨디션의 증상을 합쳐요. "자주 겪은 증상"을 날마다 한 번만 세게. */
export function mergeBody<L extends Pick<CycleLog, "day" | "flow" | "pain" | "symptoms">>(logs: L[], days: SharedDay[]) {
  const out = new Map<string, Pick<CycleLog, "day" | "flow" | "pain" | "symptoms"> & { body?: boolean }>(logs.map((l) => [l.day, l]));
  for (const d of days) {
    if (!slotsFilled(d)) continue;
    const l = out.get(d.day) ?? { day: d.day, flow: null, pain: null, symptoms: [] };
    out.set(d.day, { ...l, body: true, symptoms: [...new Set([...l.symptoms, ...SLOTS.flatMap(({ key }) => slotSymptoms(slotOf(d, key)))])] });
  }
  return [...out.values()];
}

/** 줄무늬에 보여 주는 날 수 (5주) */
export const STRIP_DAYS = 35;
type Share = { days: number; of: number };
export type BodyReview = {
  /** 몸이나 다른 칸을 하나라도 적은 날 */
  days: number;
  /** 최근 5주, 오래된 날부터. period는 적은 월경 기간 */
  strip: { day: string; period: boolean; levels: (number | null)[] }[];
  /** 아침, 점심, 저녁에 조금이라도 힘들었던 날 */
  hard: Share[];
  symptoms: { name: string; counts: number[] }[];
  /** 많이 힘든 때가 있던 날과 다른 날. 적은 날만 세요. 한쪽이라도 없으면 견줄 수 없어서 빼요 */
  factors: { label: string; bad: Share; other: Share }[];
  sleep: { bad: number; other: number } | null;
  /** 한 일과 빡빡한 정도마다, 그날과 그다음 날(next)에 많이 힘들었던 날. 두 번부터 */
  plans: { label: string; same: Share; next: Share }[];
};

export function buildBodyReview(input: { days: BodyDay[]; periods: Period[]; periodLength: number }, from: string, today: string): BodyReview {
  const days = input.days.filter((d) => d.day >= from && d.day <= today && slotsFilled(d));
  const byDay = new Map(input.days.map((d) => [d.day, d]));
  const inPeriod = (day: string) => input.periods.some((p) => p.start_on <= day && day <= (p.end_on ?? addDays(p.start_on, input.periodLength - 1)));
  const isBad = (d: BodyDay) => SLOTS.some(({ key }) => d[`${key}_body`] === 2);
  const bad = days.filter(isBad);
  const other = days.filter((d) => !isBad(d));
  const share = (list: BodyDay[], key: FactorKey): Share => {
    const known = list.filter((d) => d[key] !== null);
    // 물은 적게, 나머지는 가장 많은 쪽을 세요
    return { days: known.filter((d) => d[key] === (key === "water" ? 0 : 2)).length, of: known.length };
  };
  const sleepMean = (list: BodyDay[]) => {
    const v = list.flatMap((d) => d.sleep_min ?? []);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length / 10) * 10 : null;
  };
  const [sleepBad, sleepOther] = [sleepMean(bad), sleepMean(other)];
  const planDays = (label: string, is: (d: BodyDay) => boolean) => {
    const picked = input.days.filter((d) => d.day >= from && d.day <= today && is(d));
    const hard = (after: number): Share => {
      const known = picked.flatMap((d) => byDay.get(addDays(d.day, after)) ?? []).filter((d) => d.day <= today && slotsFilled(d));
      return { days: known.filter(isBad).length, of: known.length };
    };
    return { label, times: picked.length, same: hard(0), next: hard(1) };
  };
  // 한 일 하나씩, 그리고 같은 날 함께 한 두 가지 (일 + 약속)
  const did = [...new Set(input.days.flatMap((d) => d.did))];
  const often = (list: ReturnType<typeof planDays>[], n: number) => list.filter((p) => p.times >= 2).sort((a, b) => b.times - a.times).slice(0, n);
  const plans = [
    ...often(BUSY.map((b, i) => planDays(b.label.replace("어요", "던 날").replace("보통", "보통인 날"), (d) => d.busy === i)), 3),
    ...often(did.map((a) => planDays(a, (d) => d.did.includes(a))), 6),
    ...often(did.flatMap((a, i) => did.slice(i + 1).map((b) => planDays(`${a} + ${b}`, (d) => d.did.includes(a) && d.did.includes(b)))), 3),
  ]
    .filter((p) => p.same.of + p.next.of > 0)
    .map(({ label, same, next }) => ({ label, same, next }));
  const label: Record<FactorKey, string> = { water: "물을 적게 마셨어요", caffeine: "카페인을 두 잔 이상 마셨어요", stress: "스트레스가 많았어요", heat: "많이 더웠어요" };
  return {
    days: days.length,
    strip: Array.from({ length: STRIP_DAYS }, (_, i) => {
      const day = addDays(today, i - STRIP_DAYS + 1);
      const d = byDay.get(day);
      return { day, period: inPeriod(day), levels: SLOTS.map(({ key }) => d?.[`${key}_body`] ?? null) };
    }),
    hard: SLOTS.map(({ key }) => {
      const v = days.flatMap((d) => d[`${key}_body`] ?? []);
      return { days: v.filter((n) => n > 0).length, of: v.length };
    }),
    symptoms: REVIEW_SYMPTOMS.map((s) => ({ name: symptomName(s), counts: SLOTS.map(({ key }) => days.filter((d) => slotSymptoms(slotOf(d, key)).includes(s)).length) }))
      .filter((s) => s.counts.some(Boolean))
      .sort((a, b) => Math.max(...b.counts) - Math.max(...a.counts)),
    factors: FACTORS.map((f) => ({ label: label[f.key], bad: share(bad, f.key), other: share(other, f.key) })).filter((f) => f.bad.of > 0 && f.other.of > 0 && f.bad.days + f.other.days > 0),
    sleep: sleepBad !== null && sleepOther !== null ? { bad: sleepBad, other: sleepOther } : null,
    plans,
  };
}
