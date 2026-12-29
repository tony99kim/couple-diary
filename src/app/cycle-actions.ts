"use server";

import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";
import { CYCLE_CONSENT_VERSION } from "@/lib/consent";
import { todayKST } from "@/lib/time";
import { SLEEP_MAX, cleanPatch, type BodyPatch } from "@/lib/body";
import { CYCLE_MOODS, MEMO_MAX, MIN_GAP, SYMPTOMS, addDays, daysBetween, isDay, type CycleSettings } from "@/lib/cycle";

// 챙김 달력(월경 기록). 여기서는 상대에게 알림(notifyPartner)을 보내지 않아요. 공개 범위는 DB의 partner_cycle()이 지켜요.

export type CycleResult = { ok: boolean; reason?: "gone" | "stale" | "failed" | "date" | "near" };
const FAILED: CycleResult = { ok: false, reason: "failed" };
const done = (): CycleResult => {
  revalidatePath("/cycle");
  return { ok: true };
};

const int = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const pick = (v: unknown, list: readonly string[]) => (Array.isArray(v) ? list.filter((x) => v.includes(x)) : []);
const isPast = (d: unknown): d is string => isDay(d) && d <= todayKST() && d >= "2000-01-01";

/** 처음 켜기: 최근 시작일(없어도 돼요)과 평소 주기, 공개 범위 */
export async function startCycle(input: { starts: string[]; usualCycle: number | null; usualPeriod: number; share: "none" | "dates" | "all"; agreed: boolean }): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const starts = [...new Set(input.starts)].sort();
  if (starts.length > 6 || !starts.every(isPast)) return { ok: false, reason: "date" };
  if (starts.some((d, i) => i > 0 && daysBetween(starts[i - 1], d) < MIN_GAP)) return { ok: false, reason: "near" };
  if (!["none", "dates", "all"].includes(input.share)) return FAILED;
  // 건강 정보라서 따로 동의한 뒤에만 저장해요
  if (input.agreed !== true) return FAILED;
  if (!(await agreeCycle()).ok) return FAILED;
  if (starts.length) {
    const { error } = await supabase
      .from("cycle_periods")
      .upsert(starts.map((start_on) => ({ user_id: user.id, start_on })), { onConflict: "user_id,start_on", ignoreDuplicates: true });
    if (error) return FAILED;
  }
  // 이 줄이 생겨야 켜진 거예요. 그래서 맨 마지막에 저장해요.
  const { error } = await supabase.from("cycle_settings").upsert({
    user_id: user.id,
    usual_cycle: int(input.usualCycle, 15, 60),
    usual_period: int(input.usualPeriod, 1, 14) ?? 5,
    share_dates: input.share !== "none",
    share_ovulation: input.share === "all",
    share_symptoms: input.share === "all",
    share_body: input.share === "all",
    updated_at: new Date().toISOString(),
  });
  return error ? FAILED : done();
}

/** 월경 기록 저장에 동의 */
export async function agreeCycle(): Promise<CycleResult> {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("agree_cycle", { ver: CYCLE_CONSENT_VERSION });
  return error ? FAILED : done();
}

/** 시작일·종료일 적기와 고치기. id가 없으면 새로 적어요. */
export async function savePeriod(input: { id?: string; start: string; end: string | null }): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const { start, end } = input;
  if (!isPast(start)) return { ok: false, reason: "date" };
  if (end !== null && (!isPast(end) || end < start || daysBetween(start, end) > 30)) return { ok: false, reason: "date" };
  // 가까운 날에 이미 있으면 같은 월경을 두 번 적는 걸 막아요
  let near = supabase
    .from("cycle_periods")
    .select("id")
    .eq("user_id", user.id)
    .gt("start_on", addDays(start, -MIN_GAP))
    .lt("start_on", addDays(start, MIN_GAP));
  if (input.id) near = near.neq("id", String(input.id));
  const { data: others, error: readError } = await near.limit(1);
  if (readError) return FAILED;
  if (others.length) return { ok: false, reason: "near" };

  if (!input.id) {
    const { error } = await supabase.from("cycle_periods").insert({ user_id: user.id, start_on: start, end_on: end });
    return error ? FAILED : done();
  }
  const { data, error } = await supabase
    .from("cycle_periods")
    .update({ start_on: start, end_on: end })
    .eq("id", String(input.id))
    .eq("user_id", user.id)
    .select("id");
  if (error) return FAILED;
  revalidatePath("/cycle");
  return data.length ? { ok: true } : { ok: false, reason: "gone" };
}

export async function deletePeriod(id: string): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("cycle_periods").delete().eq("id", String(id)).eq("user_id", user.id);
  return error ? FAILED : done();
}

export type LogInput = { flow: number | null; pain: number | null; symptoms: string[]; moods: string[]; memo: string };

/** 하루 기록. base는 화면을 열 때의 updated_at (없던 날이면 null). 다른 기기에서 먼저 고쳤으면 덮어쓰지 않아요. */
export async function saveCycleLog(day: string, base: string | null, input: LogInput): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  if (!isPast(day)) return { ok: false, reason: "date" };
  const row = {
    flow: int(input.flow, 1, 3),
    pain: int(input.pain, 0, 3),
    symptoms: pick(input.symptoms, SYMPTOMS),
    moods: pick(input.moods, CYCLE_MOODS),
    memo: String(input.memo ?? "").trim().slice(0, MEMO_MAX) || null,
    updated_at: new Date().toISOString(),
  };
  const empty = row.flow === null && row.pain === null && !row.symptoms.length && !row.moods.length && !row.memo;
  const table = supabase.from("cycle_logs");
  if (base === null) {
    if (empty) return { ok: true };
    const { error } = await table.insert({ user_id: user.id, day, ...row });
    if (error?.code === "23505") return { ok: false, reason: "stale" };
    return error ? FAILED : done();
  }
  // 다 비우면 그날 기록을 지워요
  const { data, error } = await (empty ? table.delete() : table.update(row)).eq("user_id", user.id).eq("day", day).eq("updated_at", String(base)).select("day");
  if (error) return FAILED;
  // 못 저장했을 때 화면을 새로 그리면 적던 게 사라져서, 저장했을 때만 새로 그려요
  return data.length ? done() : { ok: false, reason: "stale" };
}

/** 컨디션: 누른 칸만 저장해요. 새 내용에 동의하지 않았으면 DB가 막아요. */
export async function saveBody(day: string, input: BodyPatch): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const patch = cleanPatch(input);
  if (!patch) return FAILED;
  if (!isPast(day)) return { ok: false, reason: "date" };
  const { error } = await supabase.from("cycle_days").upsert({ user_id: user.id, day, ...patch }, { onConflict: "user_id,day" });
  return error ? FAILED : done();
}

/** 설정 하나를 바꿔요 (공개 범위, 평소 주기). 바꾼 것만 저장해서 다른 설정을 덮어쓰지 않아요. */
export async function saveCycleSettings(patch: Partial<CycleSettings>): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const row: Record<string, unknown> = {};
  for (const k of ["track_ovulation", "share_dates", "share_ovulation", "share_symptoms", "share_body"] as const) {
    if (typeof patch[k] === "boolean") row[k] = patch[k];
  }
  if ("usual_cycle" in patch) row.usual_cycle = int(patch.usual_cycle, 15, 60);
  if ("usual_sleep" in patch) {
    const n = int(patch.usual_sleep, 0, SLEEP_MAX);
    if (n !== null) row.usual_sleep = n;
  }
  if ("usual_period" in patch) {
    const n = int(patch.usual_period, 1, 14);
    if (n) row.usual_period = n;
  }
  if (!Object.keys(row).length) return FAILED;
  const { data, error } = await supabase
    .from("cycle_settings")
    .update({ ...row, updated_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .select("user_id");
  if (error) return FAILED;
  revalidatePath("/cycle");
  return data.length ? { ok: true } : { ok: false, reason: "gone" };
}

/** 내 기록과 설정을 모두 지우고 처음으로. 저장에 동의한 것도 거둬요. */
export async function clearCycle(): Promise<CycleResult> {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("clear_my_cycle");
  return error ? FAILED : done();
}

// ── 진료 때 보여 주기 (나만 봐요). day가 null인 줄이 다음 진료에 말할 것이에요 ──

const visitDone = (): CycleResult => {
  revalidatePath("/cycle/visit");
  return { ok: true };
};
const visitError = (e: { code?: string }): CycleResult => ({ ok: false, reason: e.code === "23505" ? "near" : "failed" });

/** 다음 진료에 말할 것 */
export async function saveVisitNotes(input: { meds: string; asks: string }): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const text = (v: unknown) => String(v ?? "").trim().slice(0, MEMO_MAX) || null;
  const { error } = await supabase.from("cycle_visits").upsert({ user_id: user.id, day: null, meds: text(input.meds), asks: text(input.asks) }, { onConflict: "user_id,day" });
  return error ? FAILED : visitDone();
}

/** 지난 진료 날 적기 (from이 있으면 그 진료의 날짜를 바꿔요) */
export async function saveVisitDay(day: string, from?: string): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  if (!isPast(day)) return { ok: false, reason: "date" };
  if (from === undefined) {
    const { error } = await supabase.from("cycle_visits").insert({ user_id: user.id, day });
    return error ? visitError(error) : visitDone();
  }
  const { data, error } = await supabase.from("cycle_visits").update({ day }).eq("user_id", user.id).eq("day", String(from)).select("day");
  if (error) return visitError(error);
  return data.length ? visitDone() : { ok: false, reason: "gone" };
}

/** 오늘 진료 받았어요: 적어 둔 것은 오늘 진료에 남기고, 오늘부터 새로 모아요 */
export async function finishVisit(): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const { data, error } = await supabase.from("cycle_visits").update({ day: todayKST() }).eq("user_id", user.id).is("day", null).select("day");
  if (error) return visitError(error);
  return data.length ? visitDone() : saveVisitDay(todayKST());
}

/** 잘못 누른 "오늘 진료 받았어요" 되돌리기. 그 뒤에 새로 적은 것이 있으면 덮어쓰지 않아요. */
export async function undoVisit(): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const { data, error } = await supabase.from("cycle_visits").update({ day: null }).eq("user_id", user.id).eq("day", todayKST()).select("id");
  if (error) return visitError(error);
  return data.length ? visitDone() : { ok: false, reason: "gone" };
}

export async function deleteVisit(day: string): Promise<CycleResult> {
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("cycle_visits").delete().eq("user_id", user.id).eq("day", String(day));
  return error ? FAILED : visitDone();
}
