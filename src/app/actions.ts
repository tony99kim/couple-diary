"use server";

import { validBirthday } from "@/lib/special";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDots, getMe, getPeople, displayName, type Gender } from "@/lib/data";
import { sendPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPushKind } from "@/lib/push-kinds";
import { DOT_LINES_MAX, MAX, TALKS_MAX } from "@/lib/limits";
import { formatDateY, hoursAgoISO, prayerDay, shiftDay, todayKST } from "@/lib/time";
import { josa } from "@/lib/josa";
import { ASK_TAG, askedToday } from "@/lib/note-ask";
import { removePhotos } from "@/lib/photos";
import { todayPings } from "@/lib/pings";
import { ASK_AGAIN_HOURS, ASK_SHOW_HOURS, canAsk, careWords, cleanNeeds, findReact, isStale, level, moodLabel, moodVersion, needActive, parseNeeds, parseSleep, REACTS, sleepLabel, TAP_BATCH_MAX } from "@/lib/mood";
import {
  AREA_MAX,
  CUSTOM_KINDS_MAX,
  WISH_EMOJIS,
  WISH_KINDS,
  WISH_LABEL_MAX,
  cleanTabs,
  isBuiltinWishKind,
  isCustomWishKind,
  kindsWith,
  toPickForm,
  isPrice,
  normalizeUrl,
  wishMeta,
  type WishKindRow,
} from "@/lib/wish";
import { getWishTabs } from "@/lib/wish-tabs";
import { dotText, isBg, isProp } from "@/lib/dot";
import { daysTogether } from "@/lib/together";
import { VISIT_PHOTOS_MAX, mergePhotos, mergeReview } from "@/lib/visit";
import { findLinkTitle } from "@/lib/link-title";
import { NOTE_ANSWERS, NOTE_BATCH_MAX, NOTE_LABEL_MAX, NOTE_MAX, cleanKinds, defaultForm, isNoteKind, splitNote, type AnswerKey, type KindItem } from "@/lib/notes";
import { PLAN_MAX, cleanItems, isDate, mergeItems, type PlanItem } from "@/lib/plan";

/** 폼 값 꺼내기. 실수로 아주 긴 글을 붙여넣어도 앱이 무거워지지 않게 길이를 잘라요. */
const text = (fd: FormData, key: string, max = 300) => String(fd.get(key) ?? "").trim().slice(0, max);

/** tag가 같은 알림은 쌓이지 않고 최신 것 하나로 바뀌어요. */
/** 위시와 일정은 서로의 내용을 보여 줘서(담은 곳, 넣은 일정) 같이 새로 그려요 */
function refreshWishAndPlan() {
  revalidatePath("/wish", "layout");
  revalidatePath("/plan", "layout");
}

function notifyPartner(partnerId: string | undefined, title: string, body: string, url: string, tag?: string, quiet = false) {
  if (!partnerId) return;
  const me = getMe();
  after(() => Promise.all([sendPush([partnerId], { title, body, url, tag, quiet }), recordNotice(me, partnerId, { title, body, url, tag })]));
}

/** 앱 안 알림함에도 남겨요. 같은 tag의 안 읽은 알림이 있으면 새것으로 바꿔요 (푸시와 같은 방식). */
async function recordNotice(
  me: ReturnType<typeof getMe>,
  to: string,
  n: { title: string; body: string; url: string; tag?: string },
) {
  try {
    const { supabase } = await me;
    const row = { to_id: to, title: n.title.slice(0, 200), body: n.body.slice(0, 300), url: n.url, tag: n.tag ?? null, created_at: new Date().toISOString() };
    if (n.tag) {
      const { data: prev } = await supabase.from("notices").select("id").eq("to_id", to).eq("tag", n.tag).is("read_at", null).limit(1).maybeSingle();
      if (prev) {
        await supabase.from("notices").update(row).eq("id", prev.id);
        return;
      }
    }
    await supabase.from("notices").insert(row);
  } catch {
    // 알림함이 없어도(마이그레이션 전) 다른 기능은 그대로
  }
}

/** 일기에서 빠진 사진을 저장소에서도 지워요 */
async function cleanupRemovedPhotos(supabase: Awaited<ReturnType<typeof getPeople>>["supabase"], before: string[] | null | undefined, after_: string[]) {
  const keep = new Set(after_);
  await removePhotos(supabase, (before ?? []).filter((p) => !keep.has(p)));
}

// ── 일기 ──────────────────────────────────────────
export type DraftInput = { id?: string | null; title: string; content: string; is_private: boolean; photos?: string[] };

/** 임시저장: 처음이면 새 초안을 만들고, 이후엔 같은 초안을 덮어써요. */
export async function saveDraft(input: DraftInput): Promise<{ id: string; savedAt: string }> {
  const { user, supabase } = await getMe();
  const row = {
    title: input.title.trim().slice(0, MAX.title) || null,
    content: input.content.slice(0, MAX.diary),
    is_private: input.is_private,
    photos: (input.photos ?? []).slice(0, 6),
    updated_at: new Date().toISOString(),
  };
  if (input.id) {
    const { data: prev } = await supabase.from("diaries").select("photos").eq("id", input.id).eq("author_id", user.id).eq("is_draft", true).maybeSingle();
    const { data, error } = await supabase
      .from("diaries")
      .update(row)
      .eq("id", input.id)
      .eq("author_id", user.id)
      .eq("is_draft", true)
      .select("id, updated_at")
      .single();
    if (!error && data) {
      await cleanupRemovedPhotos(supabase, prev?.photos, row.photos);
      return { id: data.id, savedAt: data.updated_at };
    }
    // 이미 올린 일기면 새 임시저장본을 만들지 않아요 (같은 글이 두 번 생기지 않게)
    const { data: still } = await supabase.from("diaries").select("id").eq("id", input.id).eq("author_id", user.id).maybeSingle();
    if (still) throw new Error("이미 올린 일기예요.");
  }
  const { data, error } = await supabase
    .from("diaries")
    .insert({ ...row, is_draft: true })
    .select("id, updated_at")
    .single();
  if (error || !data) throw new Error("임시저장에 실패했어요.");
  return { id: data.id, savedAt: data.updated_at };
}

/** 올리기: 초안이면 공개로 전환, 아니면 새로 만들기 */
export async function publishDiary(input: DraftInput) {
  const { user, me, partner, supabase } = await getPeople();
  const content = input.content.trim().slice(0, MAX.diary);
  if (!content) throw new Error("내용을 적어 주세요.");
  const now = new Date().toISOString();
  const row = {
    title: input.title.trim().slice(0, MAX.title) || null,
    content,
    is_private: input.is_private,
    photos: (input.photos ?? []).slice(0, 6),
    is_draft: false,
    updated_at: now,
  };

  const tellPartner = (diaryId: string) => notifyPartner(partner?.id, `📔 ${displayName(me)}의 새 일기`, row.title ?? content.slice(0, 40), `/diary/${diaryId}`, "diary");

  let id = input.id ?? null;
  if (id) {
    const { data: existing } = await supabase.from("diaries").select("is_draft, is_private, photos").eq("id", id).eq("author_id", user.id).maybeSingle();
    if (!existing) id = null;
    else {
      const { error } = await supabase
        .from("diaries")
        .update(existing.is_draft ? { ...row, created_at: now } : row)
        .eq("id", id);
      if (error) throw new Error("일기를 저장하지 못했어요.");
      await cleanupRemovedPhotos(supabase, existing.photos, row.photos);
      if (!existing.is_draft) {
        if (input.is_private && !existing.is_private) await clearDiaryNotices(user.id, id);
        // 나만 보던 일기를 함께 보기로 바꾸면 상대에게는 새 일기예요. 날짜는 쓴 날 그대로 둬요.
        if (!input.is_private && existing.is_private) tellPartner(id);
        revalidatePath("/", "layout");
        redirect(`/diary/${id}`);
      }
    }
  }
  if (!id) {
    const { data, error } = await supabase.from("diaries").insert(row).select("id").single();
    if (error || !data) throw new Error("일기를 저장하지 못했어요.");
    id = data.id as string;
  }

  if (!input.is_private) tellPartner(id);
  revalidatePath("/", "layout");
  redirect(`/diary/${id}`);
}

/** 일기를 나만 보기로 바꾸거나 지우면, 상대 알림함에 남은 제목과 글 일부도 지워요. 보낸 사람은 지울 권한이 없어서 관리자 키로 해요. */
async function clearDiaryNotices(from: string, id: string) {
  const { error } = (await createAdminClient()?.from("notices").delete().eq("from_id", from).eq("url", `/diary/${id}`)) ?? {};
  if (error) console.error("notices", error.message);
}

/** 일기 쓰다 나갈 때 "지우고 나가기"를 고르면 임시저장본을 지워요. 올린 일기는 건드리지 않아요. */
export async function discardDraft(id: string) {
  const { user, supabase } = await getMe();
  const { data } = await supabase.from("diaries").delete().eq("id", id).eq("author_id", user.id).eq("is_draft", true).select("photos");
  await removePhotos(supabase, (data ?? []).flatMap((d) => d.photos ?? []));
  revalidatePath("/", "layout");
}

export type FoundDiary = { id: string; by: string; date: string; title: string | null; snippet: string; private: boolean };

/** 일기 찾기: 제목과 글에서 찾아 최근 것부터. 상대의 나만 보기와 임시저장은 RLS가 막아 줘요. */
export async function findDiaries(query: string): Promise<FoundDiary[]> {
  const q = String(query).normalize("NFC").trim().slice(0, MAX.find);
  if (!q) return [];
  const { user, partner, supabase } = await getPeople();
  // %와 _는 글자 그대로 찾고, 따옴표와 쉼표가 있어도 조건이 깨지지 않게 감싸요
  const like = `"%${q.replace(/[\\%_]/g, "\\$&").replace(/[\\"]/g, "\\$&")}%"`;
  const { data, error } = await supabase
    .from("diaries")
    .select("id, title, content, is_private, author_id, created_at")
    .eq("is_draft", false)
    .or(`title.ilike.${like},content.ilike.${like}`)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("찾지 못했어요.");
  return data.map((d) => {
    const at = Math.max(0, d.content.toLowerCase().indexOf(q.toLowerCase()) - 20);
    return {
      id: d.id,
      by: d.author_id === user.id ? "나" : displayName(partner),
      date: formatDateY(d.created_at),
      title: d.title,
      snippet: (at ? "…" : "") + d.content.slice(at, at + 160).replace(/\s+/g, " "),
      private: d.is_private,
    };
  });
}

export async function deleteDiary(formData: FormData) {
  const { user, supabase } = await getMe();
  const id = text(formData, "id");
  const { data, error } = await supabase.from("diaries").delete().eq("id", id).eq("author_id", user.id).select("photos");
  if (error) throw new Error("삭제하지 못했어요.");
  if (data?.length) await clearDiaryNotices(user.id, id);
  await removePhotos(supabase, (data ?? []).flatMap((d) => d.photos ?? []));
  revalidatePath("/", "layout");
  redirect("/diary");
}

export async function addComment(formData: FormData) {
  const { me, partner, supabase } = await getPeople();
  const diaryId = text(formData, "diary_id");
  const content = text(formData, "content", MAX.comment);
  if (!content) return;
  const { error } = await supabase.from("comments").insert({ diary_id: diaryId, content });
  if (error) throw new Error("댓글을 남기지 못했어요.");
  notifyPartner(partner?.id, `💬 ${displayName(me)}의 댓글`, content.slice(0, 60), `/diary/${diaryId}`, `comment-${diaryId}`);
  revalidatePath(`/diary/${diaryId}`);
}

/** 내 댓글 고치기. 상대에게 알림은 다시 보내지 않아요. */
export async function updateComment(formData: FormData): Promise<{ gone?: boolean }> {
  const { user, supabase } = await getMe();
  const content = text(formData, "content", MAX.comment);
  if (!content) return {};
  const { data, error } = await supabase
    .from("comments")
    .update({ content, edited_at: new Date().toISOString() })
    .eq("id", text(formData, "id"))
    .eq("author_id", user.id)
    .select("id");
  if (error) throw new Error("댓글을 수정하지 못했어요.");
  revalidatePath(`/diary/${text(formData, "diary_id")}`);
  // 다른 기기에서 먼저 지웠으면 "저장됨"처럼 보이지 않게 알려 줘요
  return data?.length ? {} : { gone: true };
}

export async function deleteComment(formData: FormData) {
  const { supabase } = await getMe();
  const { error } = await supabase.from("comments").delete().eq("id", text(formData, "id"));
  if (error) throw new Error("삭제하지 못했어요.");
  revalidatePath(`/diary/${text(formData, "diary_id")}`);
}

// ── 기도 한 줄 ─────────────────────────────────────
export async function savePrayer(formData: FormData) {
  const { user, me, partner, supabase } = await getPeople();
  const content = text(formData, "content", MAX.prayer);
  if (!content) return;
  const today = prayerDay();
  // 새벽 4시를 넘기며 고친 기도는 새 날의 기도가 아니라 고치던 기도에 저장해요 (어제 것까지만)
  const editing = text(formData, "date");
  const day = editing === shiftDay(today, -1) ? editing : today;
  const { data: found, error: unread } = await supabase
    .from("prayers")
    .select("id, for_date")
    .eq("author_id", user.id)
    .in("for_date", [day, today]);
  if (unread) throw new Error("기도를 저장하지 못했어요.");
  const existing = found.find((p) => p.for_date === day) ?? found[0];

  if (existing) {
    const { error } = await supabase.from("prayers").update({ content }).eq("id", existing.id);
    if (error) throw new Error("기도를 저장하지 못했어요.");
  } else {
    const { error } = await supabase.from("prayers").insert({ content, for_date: today });
    if (error) throw new Error("기도를 저장하지 못했어요.");
    notifyPartner(partner?.id, `🙏 ${displayName(me)}의 오늘 기도`, content.slice(0, 80), "/prayer", "prayer");
  }
  revalidatePath("/", "layout");
}

// ── 지금 내 마음 ────────────────────────────────────
export async function saveMood(formData: FormData) {
  const { user, me, partner, supabase } = await getPeople();
  const mood_emoji = text(formData, "mood_emoji", 16) || null;
  const mood_text = text(formData, "mood_text", MAX.mood) || null;
  const mood_need = cleanNeeds(text(formData, "mood_need", 100));
  const needs = parseNeeds(mood_need);
  const mood_energy = level(formData.get("mood_energy"));
  const mood_love = level(formData.get("mood_love"));
  // 화면을 연 뒤에 마음이 (다른 기기·탭에서) 바뀌었으면 덮어쓰지 않아요.
  // 오래 열어 둔 화면에 남은 예전 한마디가 새 한마디를 지우는 걸 막아요.
  const base = formData.get("base");
  if (typeof base === "string" && base !== moodVersion(me)) {
    revalidatePath("/", "layout");
    redirect("/mood?changed=1");
  }
  // 이모지·한마디·필요한 것이 그대로고 아직 흐려지기 전이면 (게이지만 바꿨으면) 같은 마음이에요:
  // 알림을 다시 보내지 않고, 마음 시각도 그대로 둬서 상대가 보낸 반응·챙겨줬어가 유지돼요.
  const prevNeed = needActive(me.mood_updated_at) ? me.mood_need : null;
  let same =
    !isStale(me.mood_emoji, me.mood_updated_at) &&
    !!me.mood_updated_at &&
    todayKST(new Date(me.mood_updated_at)) === todayKST() &&
    me.mood_emoji === mood_emoji &&
    me.mood_text === mood_text &&
    prevNeed === mood_need;
  // 상대가 "오늘 어때?"를 물어봤으면 같은 마음이어도 새로 남긴 답이에요
  if (same && partner && (await askedSince(supabase, partner.id, me.mood_updated_at, ASK_SHOW_HOURS))) same = false;
  const unchanged = same && me.mood_energy === mood_energy && me.mood_love === mood_love;
  const [{ error }] = await Promise.all([
    supabase
      .from("profiles")
      .update({ mood_emoji, mood_text, mood_need, mood_energy, mood_love, ...(same ? {} : { mood_updated_at: new Date().toISOString() }) })
      .eq("id", user.id),
    unchanged ? Promise.resolve() : supabase.from("mood_logs").insert({ emoji: mood_emoji, text: mood_text, need: mood_need, energy: mood_energy, love: mood_love }),
  ]);
  if (error) throw new Error("마음을 저장하지 못했어요.");
  after(() => readNotices("mood-ask"));
  // 필요한 게 있으면 그걸 알림 제목으로 (알림 한 번만 가요)
  const name = displayName(me);
  const moodLine = [mood_emoji, mood_text].filter(Boolean).join(" ");
  const sleep = parseSleep(mood_need);
  const withSleep = (body: string) => (sleep ? `${body} · 🌙 ${sleepLabel(sleep)}에 잘래` : body);
  notifyPartner(
    same ? undefined : partner?.id,
    needs.length === 1
      ? `${needs[0].emoji} ${josa(name, "이/가")} ${needs[0].push}`
      : needs.length > 1
        ? `${needs.map((n) => n.emoji).join("")} ${josa(name, "이/가")} 바라는 게 있어요`
        : `${mood_emoji ?? "🌤️"} ${name}의 지금 마음`,
    withSleep(
      needs.length === 1
        ? moodLine || "마음을 확인해 주세요"
        : needs.length > 1
          ? needs.map((n) => n.badge).join(" · ")
          : mood_text ?? "기분을 바꿨어요",
    ),
    "/",
    "mood",
  );
  revalidatePath("/", "layout");
  if (formData.get("back") === "1") redirect("/");
}

// ── 오늘 어때? ─────────────────────────────────────
/** from이 최근 hours시간 안에, 그리고 since(받은 사람이 마음을 남긴 때) 뒤에 물어봤는지 */
async function askedSince(supabase: Awaited<ReturnType<typeof getPeople>>["supabase"], from: string, since: string | null, hours: number) {
  const floor = hoursAgoISO(hours);
  const { count } = await supabase
    .from("mood_pings")
    .select("id", { count: "exact", head: true })
    .eq("kind", "ask")
    .eq("from_id", from)
    .gte("created_at", since && Date.parse(since) > Date.parse(floor) ? since : floor);
  return !!count;
}

/** 상대에게 "오늘 어때?" 물어보기. 그사이 상대가 마음을 남겼으면 물어보지 않고 화면만 새로 그려요. */
export async function askMood() {
  const { user, me, partner, supabase } = await getPeople();
  if (!partner) throw new Error("아직 상대가 없어요.");
  if (canAsk(partner) && !(await askedSince(supabase, user.id, partner.mood_updated_at, ASK_AGAIN_HOURS))) {
    const { error } = await supabase.from("mood_pings").insert({ to_id: partner.id, kind: "ask" });
    if (error) throw new Error("물어보지 못했어요.");
    notifyPartner(partner.id, `💬 ${josa(displayName(me), "이/가")} 물어봤어요`, "오늘 어때?", "/", "mood-ask");
  }
  revalidatePath("/", "layout");
}

/** "오늘 어때?"에 답하기. 답이 그대로 지금 마음이 돼요 (게이지는 그대로). */
export async function answerMood(input: { emoji: string; text: string; need: string }) {
  const { user, me, partner, supabase } = await getPeople();
  const label = moodLabel(input.emoji);
  if (!label) throw new Error("기분을 골라 주세요.");
  const mood_emoji = input.emoji;
  const mood_text = String(input.text ?? "").trim().slice(0, MAX.mood) || label;
  const mood_need = cleanNeeds(String(input.need ?? "").slice(0, 100));
  const { error } = await supabase
    .from("profiles")
    .update({ mood_emoji, mood_text, mood_need, mood_updated_at: new Date().toISOString() })
    .eq("id", user.id);
  if (error) throw new Error("답하지 못했어요.");
  after(() => readNotices("mood-ask"));
  await supabase.from("mood_logs").insert({ emoji: mood_emoji, text: mood_text, need: mood_need, energy: me.mood_energy, love: me.mood_love });
  const sleep = parseSleep(mood_need);
  const extra = [...parseNeeds(mood_need).map((n) => `${n.emoji} ${n.badge}`), ...(sleep ? [`🌙 ${sleepLabel(sleep)}에 잘래`] : [])];
  notifyPartner(partner?.id, `💬 ${josa(displayName(me), "이/가")} 답했어요`, [`${mood_emoji} ${mood_text}`, ...extra].join(" · "), "/", "mood");
  revalidatePath("/", "layout");
}

// ── 이따 말해줄게 ───────────────────────────────────
/** 제목만 담아요. 알림에는 제목을 넣지 않아요 (만나서 듣는 재미, 잠금 화면). */
export async function addTalk(title: string): Promise<{ full?: boolean }> {
  const { user, me, partner, supabase } = await getPeople();
  const t = String(title ?? "").trim().slice(0, MAX.talk);
  if (!t) return {};
  const { count } = await supabase.from("talks").select("id", { count: "exact", head: true }).eq("author_id", user.id).is("heard_at", null);
  if ((count ?? 0) >= TALKS_MAX) return { full: true };
  const { error } = await supabase.from("talks").insert({ title: t });
  if (error) throw new Error("담지 못했어요.");
  // 이미 한 얘기는 하루 지나면 지워요 (되돌리기는 바로 할 때만 필요해서)
  await supabase.from("talks").delete().eq("author_id", user.id).lt("heard_at", hoursAgoISO(24));
  notifyPartner(partner?.id, `🤫 ${josa(displayName(me), "이/가")} 말해줄 얘기가 생겼대요`, "무슨 얘기인지 제목만 살짝 볼까요?", "/", "talk");
  revalidatePath("/");
  return {};
}

/** 궁금해!: 상대가 담은 얘기에만, 한 번만 */
export async function wantTalk(id: string): Promise<{ gone?: boolean }> {
  const { user, me, partner, supabase } = await getPeople();
  const { data, error } = await supabase
    .from("talks")
    .update({ wanted_at: new Date().toISOString() })
    .eq("id", id)
    .neq("author_id", user.id)
    .is("heard_at", null)
    .is("wanted_at", null)
    .select("id");
  if (error) throw new Error("보내지 못했어요.");
  if (data?.length) notifyPartner(partner?.id, `👀 ${josa(displayName(me), "이/가")} 궁금해해요`, "이따 꼭 말해 주세요", "/", "talk-want");
  revalidatePath("/");
  return data?.length ? {} : { gone: true };
}

/** 들었어 / 말했어 (heard=false면 되돌리기). 둘 다 누를 수 있어요. */
export async function hearTalk(id: string, heard: boolean): Promise<{ gone?: boolean }> {
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("talks").update({ heard_at: heard ? new Date().toISOString() : null }).eq("id", id).select("id");
  if (error) throw new Error("바꾸지 못했어요.");
  revalidatePath("/");
  return data?.length ? {} : { gone: true };
}

export async function deleteTalk(id: string) {
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("talks").delete().eq("id", id).eq("author_id", user.id);
  if (error) throw new Error("삭제하지 못했어요.");
  revalidatePath("/");
}

/** 도트 친구 꾸미기: 고른 것만 바꿔요. 저장한 시각을 돌려줘요 (my-look.ts) */
export async function saveDot(change: { skin?: string; prop?: string; bg?: string; glasses?: boolean | null }): Promise<number> {
  const [{ user, supabase }, { mine }] = await Promise.all([getPeople(), getDots()]);
  if (!mine) throw new Error("캐릭터가 없어요.");
  const row: typeof change = {};
  if (mine.sheet.some((s) => s.key === change.skin)) row.skin = change.skin;
  if (change.prop && isProp(change.prop)) row.prop = change.prop;
  if (change.bg && isBg(change.bg)) row.bg = change.bg;
  if (typeof change.glasses === "boolean") row.glasses = change.glasses;
  if (!Object.keys(row).length) return Date.now();
  const { error } = await supabase.from("dot_friends").update(row).eq("user_id", user.id);
  if (error) throw new Error("캐릭터를 저장하지 못했어요.");
  revalidatePath("/", "layout");
  return Date.now();
}

/** 캐릭터가 홈에서 말할 유행어 더하기. who: 내 캐릭터, 상대 캐릭터, 둘 다. 이미 있는 말은 또 넣지 않고, 자리가 모자라면 하나도 넣지 않아요. */
export async function addDotLines(input: string[], who: "me" | "partner" | "both"): Promise<{ full?: boolean }> {
  const [{ user, partner, supabase }, { mine }] = await Promise.all([getPeople(), getDots()]);
  if (!mine) throw new Error("캐릭터가 없어요.");
  if (!Array.isArray(input)) return {};
  const texts = [...new Set(input.slice(0, 1000).flatMap((t) => dotText(t) ?? []))];
  const says = who === "me" ? user.id : who === "partner" ? (partner?.id ?? null) : null;
  const { data: now, error: unread } = await supabase.from("dot_lines").select("text, says");
  if (unread) throw new Error("더하지 못했어요.");
  const fresh = texts.filter((t) => !now.some((l) => l.text === t && (!l.says || l.says === says)));
  if (!fresh.length) return {};
  if (now.length + fresh.length > DOT_LINES_MAX) return { full: true };
  const { error } = await supabase.from("dot_lines").insert(fresh.map((text) => ({ text, says })));
  if (error) throw new Error("더하지 못했어요.");
  revalidatePath("/", "layout");
  return {};
}

/**
 * 유행어 수정하기. 바꾼 것만 보내요. "둘 다"와 내 캐릭터 것만 돼요 (DB 정책 "dot lines update").
 * gone: 그 사이 지워졌거나 상대 것이 됐어요. same: 같은 말이 이미 있어요.
 */
export async function updateDotLine(id: string, change: { text?: string; who?: "me" | "partner" | "both" }): Promise<{ gone?: boolean; same?: boolean }> {
  const { user, partner, supabase } = await getPeople();
  const { data: all, error: unread } = await supabase.from("dot_lines").select("id, text, says");
  if (unread) throw new Error("수정하지 못했어요.");
  const old = all.find((l) => l.id === id);
  if (!old || (partner && old.says === partner.id)) return { gone: true };
  const row: { text?: string; says?: string | null } = {};
  if (change.text !== undefined) {
    const text = dotText(change.text);
    if (!text) throw new Error("수정하지 못했어요.");
    row.text = text;
  }
  if (change.who === "both") row.says = null;
  if (change.who === "me") row.says = user.id;
  if (change.who === "partner") {
    if (!partner) throw new Error("아직 상대가 없어요.");
    row.says = partner.id;
  }
  if (!Object.keys(row).length) return {};
  const next = { ...old, ...row };
  if (all.some((l) => l.id !== id && l.text === next.text && (!l.says || !next.says || l.says === next.says))) return { same: true };
  const { data: done, error } = await supabase.from("dot_lines").update(row).eq("id", id).select("id");
  if (error) throw new Error("수정하지 못했어요.");
  revalidatePath("/", "layout");
  return done.length ? {} : { gone: true };
}

/** "둘 다"와 내 캐릭터 것만 지워져요 (DB 정책 "dot lines delete") */
export async function deleteDotLine(id: string) {
  const { supabase } = await getMe();
  const { error } = await supabase.from("dot_lines").delete().eq("id", id);
  if (error) throw new Error("삭제하지 못했어요.");
  revalidatePath("/", "layout");
}

/** 상대 마음에 반응 보내기 / 챙겨줬어 / 보고 싶어 콕 */
/** 반응·콕을 5분 안에 또 보내면 알림은 소리·진동 없이 내용만 바뀌어요 (회사에서 계속 울리지 않게) */
const QUIET_MS = 5 * 60 * 1000;
async function sentRecently(supabase: Awaited<ReturnType<typeof getPeople>>["supabase"], from: string, kind: "react" | "poke") {
  const { count } = await supabase
    .from("mood_pings")
    .select("id", { count: "exact", head: true })
    .eq("kind", kind)
    .eq("from_id", from)
    .gte("created_at", new Date(Date.now() - QUIET_MS).toISOString());
  return !!count;
}

/**
 * ids: 누를 때마다 하나씩 붙인 id (빠르게 누르면 여러 개가 한 번에 와요).
 * 이미 저장된 id는 건너뛰어서, 답을 못 받아 다시 보내도 두 번 세지 않아요.
 */
export async function sendMoodPing(
  kind: "react" | "care" | "poke",
  value?: string,
  ids?: string[],
): Promise<{ count?: number; gone?: boolean }> {
  const { user, me, partner, supabase } = await getPeople();
  if (!partner) throw new Error("아직 상대가 없어요.");
  const name = displayName(me);
  const save = (row: { kind: "react" | "poke"; value?: string }) => {
    const taps = Array.isArray(ids) && ids.length ? ids.slice(0, TAP_BATCH_MAX).map(String) : [crypto.randomUUID()];
    return supabase
      .from("mood_pings")
      .upsert(taps.map((id) => ({ id, to_id: partner.id, ...row })), { onConflict: "id", ignoreDuplicates: true });
  };

  if (kind === "react") {
    const r = findReact(value);
    if (!r) return {};
    // 콕처럼 몇 번이든 보낼 수 있어요. 알림은 하나로 합쳐서, 오늘 보낸 반응 횟수를 모두 보여줘요.
    const quiet = await sentRecently(supabase, user.id, "react");
    const { error } = await save({ kind, value: r.key });
    if (error) throw new Error("반응을 보내지 못했어요.");
    const counts = (await todayPings(supabase)).reacts(user.id);
    const n = counts[r.key];
    const summary = REACTS.filter((x) => counts[x.key])
      .map((x) => `${x.emoji} ${counts[x.key]}`)
      .join(" · ");
    notifyPartner(partner.id, `${r.emoji} ${josa(name, "이/가")} ${r.push}`, `오늘 받은 마음 ${summary || `${r.emoji} 1`}`, "/", "mood-react", quiet);
    revalidatePath("/", "layout");
    return { count: n || undefined };
  } else if (kind === "care") {
    const needs = parseNeeds(partner.mood_need);
    // 예전 화면에서 눌렀는데 그사이 상대가 "필요해"를 풀었으면 알려 줘요
    if (!needs.length || !partner.mood_updated_at || !needActive(partner.mood_updated_at)) return { gone: true };
    // 이번 마음에 이미 눌렀으면 또 보내지 않아요
    const { count } = await supabase
      .from("mood_pings")
      .select("id", { count: "exact", head: true })
      .eq("kind", "care")
      .eq("from_id", user.id)
      .gte("created_at", partner.mood_updated_at);
    if (!count) {
      const { error } = await supabase.from("mood_pings").insert({ to_id: partner.id, kind, value: needs[0].key });
      if (error) throw new Error("보내지 못했어요.");
      notifyPartner(partner.id, `♥ ${josa(name, "이/가")} ${careWords(needs).push}`, needs.map((n) => `${n.emoji} ${n.care}`).join(" · "), "/", "mood-care");
    }
  } else {
    const quiet = await sentRecently(supabase, user.id, "poke");
    const { error } = await save({ kind: "poke" });
    if (error) throw new Error("보내지 못했어요.");
    const count = (await todayPings(supabase)).pokes(user.id);
    notifyPartner(partner.id, `🥺 ${josa(name, "이/가")} 보고 싶대요`, `오늘 ${count || 1}번째 콕`, "/", "poke", quiet);
    revalidatePath("/", "layout");
    return { count: count || undefined };
  }
  revalidatePath("/", "layout");
  return {};
}

// ── 위시리스트 ─────────────────────────────────────
export async function addWish(formData: FormData) {
  const { me, partner, supabase } = await getPeople();
  const kind = text(formData, "kind");
  const title = text(formData, "title", MAX.title);
  if (!title) return;
  const k = wishMeta(kind, isBuiltinWishKind(kind) ? [] : (await getWishTabs()).custom);
  if (!k) throw new Error("그사이 지워진 분류예요.");
  const url = normalizeUrl(text(formData, "url", 2000));
  const price = Number(formData.get("price"));
  const { error } = await supabase.from("wishes").insert({
    kind,
    title,
    url,
    memo: text(formData, "memo", MAX.memo) || null,
    area: k.area ? text(formData, "area", AREA_MAX) || null : null,
    price: k.price && isPrice(price) ? price : null,
    trip: k.trip && formData.get("trip") === "true",
  });
  if (error) throw new Error("위시를 추가하지 못했어요.");

  notifyPartner(partner?.id, `${k.emoji} ${k.label} 추가 (${displayName(me)})`, title, `/wish?kind=${kind}`, `wish-${kind}`);
  revalidatePath("/wish");
}

export async function toggleWish(formData: FormData) {
  const { supabase } = await getMe();
  // 화면이 예전 상태여도 누른 버튼대로 바뀌게, "바꿀 값"을 받아요 (예전 화면은 "지금 값"을 보내요)
  const to = formData.get("to");
  const done = typeof to === "string" ? to === "true" : formData.get("done") !== "true";
  const { error } = await supabase
    .from("wishes")
    .update(done ? { done, done_at: new Date().toISOString() } : { done, done_at: null, visited_on: null })
    .eq("id", text(formData, "id"))
    .neq("done", done);
  if (error) throw new Error("저장하지 못했어요.");
  refreshWishAndPlan();
}

export async function deleteWish(formData: FormData) {
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("wishes").delete().eq("id", text(formData, "id")).select("photos, kind");
  if (error) throw new Error("삭제하지 못했어요.");
  await removePhotos(supabase, (data ?? []).flatMap((w) => w.photos ?? []));
  revalidatePath("/wish");
  if (formData.get("back") === "1") redirect(`/wish?kind=${data?.[0]?.kind ?? "place"}`);
}

/** 여러 개 한꺼번에 지우기 (둘 다 지울 수 있어요) */
export async function deleteWishes(ids: string[]) {
  const { supabase } = await getMe();
  const list = ids.filter((id) => typeof id === "string").slice(0, 200);
  if (list.length === 0) return;
  const { data, error } = await supabase.from("wishes").delete().in("id", list).select("photos");
  if (error) throw new Error("지우지 못했어요.");
  await removePhotos(supabase, (data ?? []).flatMap((w) => w.photos ?? []));
  revalidatePath("/wish");
}

/** 목록에서 고른 것들을 한꺼번에 "다녀왔어요"로. 이미 표시된 것(날짜·후기가 있는 것)은 건드리지 않아요. */
export async function markWishesDone(ids: string[]) {
  const { supabase } = await getMe();
  const list = ids.filter((id) => typeof id === "string").slice(0, 200);
  if (list.length === 0) return;
  const { custom } = await getWishTabs();
  const done = { done: true, done_at: new Date().toISOString() };
  const results = await Promise.all([
    supabase.from("wishes").update({ ...done, visited_on: todayKST() }).in("id", list).in("kind", kindsWith(custom, (m) => m.record)).eq("done", false),
    supabase.from("wishes").update(done).in("id", list).in("kind", kindsWith(custom, (m) => !m.record && !!m.done)).eq("done", false),
  ]);
  if (results.some((r) => r.error)) throw new Error("표시하지 못했어요.");
  refreshWishAndPlan();
}

/** 목록에서 고른 것들의 "다녀왔어요"를 한꺼번에 취소해요 (사진·후기·별점은 남겨 둬요) */
export async function unmarkWishesDone(ids: string[]) {
  const { supabase } = await getMe();
  const list = ids.filter((id) => typeof id === "string").slice(0, 200);
  if (list.length === 0) return;
  const { error } = await supabase.from("wishes").update({ done: false, done_at: null, visited_on: null }).in("id", list).eq("done", true);
  if (error) throw new Error("되돌리지 못했어요.");
  refreshWishAndPlan();
}

/** 이름·링크·메모 고치기 */
export async function updateWish(formData: FormData): Promise<{ gone?: boolean }> {
  const { supabase } = await getMe();
  const id = text(formData, "id");
  const title = text(formData, "title", MAX.title);
  if (!id || !title) return {};
  // 고친 칸만 저장해요. 그동안 상대가 다른 칸을 고쳤으면 그건 그대로 남아요.
  const changed = (key: string, max: number) => {
    const base = formData.get(`base_${key}`);
    return typeof base !== "string" || text(formData, key, max) !== base.trim().slice(0, max);
  };
  const patch: { title?: string; url?: string | null; memo?: string | null; area?: string | null; price?: number | null; trip?: boolean } = {};
  if (changed("title", MAX.title)) patch.title = title;
  if (changed("url", 2000)) patch.url = normalizeUrl(text(formData, "url", 2000));
  if (changed("memo", MAX.memo)) patch.memo = text(formData, "memo", MAX.memo) || null;
  // 동네·가격대는 그 칸이 있는 종류에서만 보내요
  if (formData.has("area") && changed("area", AREA_MAX)) patch.area = text(formData, "area", AREA_MAX) || null;
  if (formData.has("trip") && changed("trip", 5)) patch.trip = formData.get("trip") === "true";
  if (formData.has("price") && changed("price", 2)) {
    const price = Number(formData.get("price"));
    patch.price = isPrice(price) ? price : null;
  }
  // 상대가 그사이 위시를 지웠으면 고친 게 어디에도 저장되지 않으니 알려 줘요
  const { data, error } = Object.keys(patch).length
    ? await supabase.from("wishes").update(patch).eq("id", id).select("id")
    : await supabase.from("wishes").select("id").eq("id", id);
  if (error) throw new Error("수정하지 못했어요.");
  revalidatePath("/wish");
  revalidatePath(`/wish/${id}`);
  return data?.length ? {} : { gone: true };
}

/** 다녀온 기록을 "아직 안 가봤어요"로 되돌리기 (사진·후기는 남겨 둬요) */
export async function unvisitWish(formData: FormData) {
  const { supabase } = await getMe();
  const id = text(formData, "id");
  const { error } = await supabase.from("wishes").update({ done: false, done_at: null, visited_on: null }).eq("id", id);
  if (error) throw new Error("되돌리지 못했어요.");
  revalidatePath("/wish");
  revalidatePath(`/wish/${id}`);
}

/** ♥를 누른 것은 목록 맨 위로 (그 뒤에는 원하는 자리로 옮길 수 있어요) */
const likedNow = () => ({ liked_at: new Date().toISOString(), sort: Date.now() / 1000 });

/** 꾹 눌러 옮긴 순서. 두 사람이 같은 순서를 봐요. */
export async function reorderWishes(ids: string[]): Promise<{ ok: boolean }> {
  const { supabase } = await getMe();
  const list = [...new Set(ids.filter((id) => typeof id === "string"))].slice(0, 1000);
  if (list.length < 2) return { ok: false };
  const { error } = await supabase.rpc("reorder_wishes", { ids: list });
  if (error) return { ok: false };
  revalidatePath("/wish");
  return { ok: true };
}

/** "나도 가고 싶어 ♥": 상대가 넣은 곳·음식에만 눌러요. want는 바꿀 값이라 예전 화면에서 눌러도 누른 대로 돼요. */
export async function likeWish(id: string, want: boolean): Promise<{ gone?: boolean }> {
  const { user, me, partner, supabase } = await getPeople();
  if (typeof id !== "string" || !id) return {};
  let q = supabase
    .from("wishes")
    .update(want ? likedNow() : { liked_at: null })
    .eq("id", id)
    .neq("author_id", user.id)
    .in("kind", kindsWith((await getWishTabs()).custom, (m) => !!m.want));
  q = want ? q.is("liked_at", null) : q.not("liked_at", "is", null);
  const { data, error } = await q.select("title, kind");
  if (error) throw new Error("저장하지 못했어요.");
  if (want && data?.length) {
    const w = data[0];
    const k = wishMeta(w.kind, isBuiltinWishKind(w.kind) ? [] : (await getWishTabs()).custom) ?? WISH_KINDS.place;
    notifyPartner(partner?.id, `♥ ${displayName(me)}도 ${k.want} 싶대요`, `${k.emoji} ${w.title}`, `/wish/${id}`, `wish-like-${id}`);
  }
  if (!data?.length) {
    const { data: still } = await supabase.from("wishes").select("id").eq("id", id);
    if (!still?.length) return { gone: true };
  }
  revalidatePath("/wish");
  revalidatePath(`/wish/${id}`);
  return {};
}

/** 목록에서 고른 것들에 한꺼번에 "나도 가고 싶어 ♥". 상대가 담은 것 중 아직 안 누른 것에만 남고, 알림은 한 번만 가요. */
export async function likeWishes(ids: string[]): Promise<{ count: number }> {
  const { user, me, partner, supabase } = await getPeople();
  const list = ids.filter((id) => typeof id === "string").slice(0, 200);
  if (list.length === 0) return { count: 0 };
  const { data, error } = await supabase
    .from("wishes")
    .update(likedNow())
    .in("id", list)
    .neq("author_id", user.id)
    .in("kind", kindsWith((await getWishTabs()).custom, (m) => !!m.want))
    .eq("done", false)
    .is("liked_at", null)
    .select("id, title, kind");
  if (error) throw new Error("저장하지 못했어요.");
  if (data.length > 0) {
    const w = data[0];
    const k = wishMeta(w.kind, isBuiltinWishKind(w.kind) ? [] : (await getWishTabs()).custom) ?? WISH_KINDS.place;
    const more = data.length > 1;
    notifyPartner(
      partner?.id,
      `♥ ${displayName(me)}도 ${k.want} 싶대요`,
      `${k.emoji} ${w.title}${more ? ` 외 ${data.length - 1}개` : ""}`,
      more ? `/wish?kind=${w.kind}` : `/wish/${w.id}`,
      `wish-like-${w.id}`,
    );
  }
  revalidatePath("/wish", "layout");
  return { count: data.length };
}

/** 상대의 받고 싶은 선물을 "내가 준비할게"로 몰래 찜해요. 찜한 사람에게만 보여요 (알림도 안 가요). */
export async function reserveGift(id: string, want: boolean): Promise<{ gone?: boolean }> {
  const { user, supabase } = await getMe();
  if (typeof id !== "string" || !id) return {};
  const { data: w } = await supabase.from("wishes").select("author_id, kind").eq("id", id).maybeSingle();
  if (!w) return { gone: true };
  if (w.kind !== "gift" || w.author_id === user.id) return {};
  const { error } = want
    ? await supabase.from("gift_reservations").upsert({ wish_id: id, user_id: user.id }, { onConflict: "wish_id,user_id", ignoreDuplicates: true })
    : await supabase.from("gift_reservations").delete().eq("wish_id", id).eq("user_id", user.id);
  if (error) throw new Error("저장하지 못했어요.");
  revalidatePath("/wish");
  revalidatePath(`/wish/${id}`);
  return {};
}

export type WishTabsInput = {
  /** 탭 순서와 숨김 (나에게만) */
  tabs: { key: string; hidden: boolean }[];
  /** 새로 만든 분류 (둘 다에게) */
  added: WishKindRow[];
  /** 이름, 그림, 형식을 바꾼 분류. 바꾼 것만 보내서 그사이 상대가 바꾼 다른 분류는 그대로 둬요. */
  changed: WishKindRow[];
  removed: string[];
};

/** 위시 분류 바꾸기 저장. 지우기를 먼저 해서, 위시가 담긴 분류가 있으면 아무것도 바꾸지 않고 알려 줘요 (used). */
export async function saveWishTabs(input: WishTabsInput): Promise<{ ok: boolean; reason?: "used" | "full" | "failed" }> {
  const { user, supabase } = await getMe();
  const clean = (rows: WishKindRow[]) =>
    rows.slice(0, CUSTOM_KINDS_MAX).flatMap(({ key, label, emoji, form }) => {
      const name = String(label ?? "").trim().slice(0, WISH_LABEL_MAX);
      return isCustomWishKind(key) && name ? [{ key, label: name, emoji: WISH_EMOJIS.find((e) => e === emoji) ?? "⭐", form: toPickForm(form) }] : [];
    });
  const [added, changed, removed] = [clean(input.added), clean(input.changed), input.removed.filter(isCustomWishKind)];
  const tabs = cleanTabs(input.tabs);
  if (!tabs.some((t) => !t.hidden)) return { ok: false, reason: "failed" };

  if (removed.length > 0) {
    const { error } = await supabase.from("wish_kinds").delete().in("key", removed);
    // 23503: 아직 위시가 담겨 있어요
    if (error) return { ok: false, reason: error.code === "23503" ? "used" : "failed" };
  }
  if (added.length > 0) {
    const { count, error: countError } = await supabase.from("wish_kinds").select("key", { count: "exact", head: true }).not("key", "in", `(${added.map((k) => k.key).join(",")})`);
    if (countError) return { ok: false, reason: "failed" };
    if ((count ?? 0) + added.length > CUSTOM_KINDS_MAX) return { ok: false, reason: "full" };
    // 저장하다 끊겨서 다시 눌러도 두 번 만들어지지 않게, 이미 있으면 내용만 맞춰요
    for (const row of added) {
      const { error } = await supabase.from("wish_kinds").insert(row);
      if (error?.code === "23505") changed.push(row);
      else if (error) return { ok: false, reason: "failed" };
    }
  }
  for (const { key, label, emoji, form } of changed) {
    const { error } = await supabase.from("wish_kinds").update({ label, emoji, form }).eq("key", key);
    if (error) return { ok: false, reason: "failed" };
  }
  const { error } = await supabase.from("wish_settings").upsert({ user_id: user.id, tabs });
  if (error) return { ok: false, reason: "failed" };
  refreshWishAndPlan();
  return { ok: true };
}

/** 네이버 지도 링크에서 가게 이름 찾기 (이름 칸이 비어 있을 때 채워 주기용) */
export async function linkTitle(raw: string): Promise<string> {
  await getMe();
  return findLinkTitle(String(raw ?? ""));
}

// ── 설정 ──────────────────────────────────────────
export async function saveNickname(formData: FormData) {
  const { user, supabase } = await getMe();
  const nickname = text(formData, "nickname");
  if (!nickname) return;
  const { error } = await supabase.from("profiles").update({ nickname: nickname.slice(0, MAX.nickname) }).eq("id", user.id);
  if (error) throw new Error("이름을 저장하지 못했어요.");
  revalidatePath("/", "layout");
}

/** 성별 고르기. 챙김 달력의 화면이 이걸로 나뉘어요. */
export async function saveGender(gender: Gender) {
  if (gender !== "f" && gender !== "m") return;
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("profiles").update({ gender }).eq("id", user.id);
  if (error) throw new Error("성별을 저장하지 못했어요.");
  revalidatePath("/", "layout");
}

/** 내 생일 저장. "MM-DD"나 "YYYY-MM-DD"만 받고, null이면 지워요. */
export async function saveBirthday(birthday: string | null): Promise<boolean> {
  if (birthday !== null && !validBirthday(birthday, todayKST())) return false;
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("profiles").update({ birthday }).eq("id", user.id);
  if (error) return false;
  revalidatePath("/", "layout");
  return true;
}

export type SaveState = { ok: boolean; msg: string; at: number } | null;

export async function saveTogetherSince(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const { supabase } = await getMe();
  const v = text(formData, "together_since", 10);
  const today = todayKST();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= today && v >= "1950-01-01" ? v : null;
  if (v && !d) return { ok: false, msg: "날짜를 다시 확인해 주세요. 오늘 이후 날짜는 안 돼요.", at: Date.now() };
  const { error } = await supabase.rpc("set_together_since", { d });
  if (error) return { ok: false, msg: "저장하지 못했어요. 잠시 뒤 다시 해 주세요.", at: Date.now() };
  revalidatePath("/", "layout");
  if (!d) return { ok: true, msg: "사귄 날을 지웠어요.", at: Date.now() };
  return { ok: true, msg: `저장했어요! 오늘이 함께한 지 ${daysTogether(d, today).toLocaleString("ko-KR")}일째예요 💕`, at: Date.now() };
}

// ── 커플 연결 ───────────────────────────────────────
export type ConnectResult = "ok" | "invalid" | "self" | "already" | "taken" | "limit" | "failed";

/** 상대의 초대 코드로 연결해요. 규칙은 DB의 connect_couple()에 있어요. */
export async function connectCouple(code: string): Promise<ConnectResult> {
  const { user, me, supabase } = await getPeople();
  const { data, error } = await supabase.rpc("connect_couple", { invite: String(code ?? "").slice(0, 40) });
  if (error) return "failed";
  if (data === "ok") {
    const { data: other } = await supabase.from("profiles").select("id").neq("id", user.id).maybeSingle();
    notifyPartner(other?.id, `💞 ${josa(displayName(me), "과/와")} 연결됐어요`, "이제 둘만의 공간을 함께 써요", "/", "couple");
    revalidatePath("/", "layout");
  }
  return data as ConnectResult;
}

/** 내 초대 코드를 새로 만들어요. 예전 코드는 바로 못 쓰게 돼요. */
export async function renewInviteCode() {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("my_invite_code", { renew: true });
  if (error) throw new Error("코드를 새로 만들지 못했어요.");
  revalidatePath("/connect");
}

/** 연결 끊기. 함께 쓴 기록은 지우지 않고 숨겨요. */
export async function leaveCouple(): Promise<{ ok: boolean }> {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("leave_couple");
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

// ── 알림함 ─────────────────────────────────────────
/** 안 읽은 알림 수. path(주소와 ?뒤까지)를 주면 그 화면으로 가는 알림은 읽음으로 바꿔요 (홈 제외). */
export async function noticeCount(path?: string): Promise<number> {
  const { user, supabase } = await getMe();
  if (path?.startsWith("/") && !/^\/(\?|$)/.test(path)) {
    const seen = [path, path.split("?")[0]];
    // 위시는 분류를 안 고르고 열면 내 첫 번째 탭이 보여요
    if (path === "/wish") {
      const { tabs } = await getWishTabs();
      seen.push(`/wish?kind=${(tabs.find((t) => !t.hidden) ?? tabs[0]).key}`);
    }
    await supabase.from("notices").update({ read_at: new Date().toISOString() }).eq("to_id", user.id).in("url", seen).is("read_at", null);
  }
  const { count, error } = await supabase.from("notices").select("id", { count: "exact", head: true }).eq("to_id", user.id).is("read_at", null);
  return error ? 0 : (count ?? 0);
}

/** 홈에서 답하거나 열어 본 소식은 종에서도 읽음으로 (홈을 열기만 해서는 읽음이 되지 않아요) */
async function readNotices(...tags: string[]) {
  const { user, supabase } = await getMe();
  await supabase.from("notices").update({ read_at: new Date().toISOString() }).eq("to_id", user.id).in("tag", tags).is("read_at", null);
}

/** "이따 말해줄게"를 열어 봤을 때 */
export async function readTalkNotices() {
  await readNotices("talk", "talk-want");
}

/** 알림함을 열면 모두 읽음. 30일 지난 알림은 정리해요. */
export async function readAllNotices() {
  const { user, supabase } = await getMe();
  await Promise.all([
    supabase.from("notices").update({ read_at: new Date().toISOString() }).eq("to_id", user.id).is("read_at", null),
    supabase.from("notices").delete().eq("to_id", user.id).lt("created_at", new Date(Date.now() - 30 * 86400000).toISOString()),
  ]);
}

/** 받은 알림 하나 지우기. 내 알림함에서만 사라지고 일기·댓글 같은 원래 글은 그대로예요. */
export async function deleteNotice(id: string): Promise<{ ok: boolean }> {
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("notices").delete().eq("to_id", user.id).eq("id", id);
  if (error) return { ok: false };
  revalidatePath("/notices");
  return { ok: true };
}

/** 받은 알림 모두 지우기. upTo(화면 맨 위 알림의 시각)보다 나중에 온 건 아직 못 봤으니 남겨요. */
export async function clearNotices(upTo: string): Promise<{ ok: boolean }> {
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("notices").delete().eq("to_id", user.id).lte("created_at", upTo);
  if (error) return { ok: false };
  revalidatePath("/notices");
  return { ok: true };
}

export async function savePushSubscription(sub: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}) {
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("push_subscriptions").upsert({
    endpoint: sub.endpoint,
    user_id: user.id,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
  });
  if (error) throw new Error("알림 등록에 실패했어요. 잠시 뒤 다시 시도해 주세요.");
}

export async function removePushSubscription(endpoint: string) {
  const { supabase } = await getMe();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

/** 알림 종류 하나를 켜거나 꺼요. 끈 것만 한 줄씩 남겨서, 두 기기에서 따로 바꿔도 서로 덮어쓰지 않아요. */
export async function setPushKind(kind: string, on: boolean) {
  if (!isPushKind(kind)) return;
  const { user, supabase } = await getMe();
  const { error } = on
    ? await supabase.from("push_off").delete().eq("user_id", user.id).eq("kind", kind)
    : await supabase.from("push_off").upsert({ user_id: user.id, kind });
  if (error) throw new Error("알림 설정을 바꾸지 못했어요.");
  revalidatePath("/settings");
}

export async function sendTestPush() {
  const { user } = await getMe();
  await sendPush([user.id], { title: "💌 알림 테스트", body: "알림이 잘 와요!", url: "/settings" });
}

// ── 하트 반응 ─────────────────────────────────────
/** want: 누른 뒤 바라는 상태 (true = 하트 켜기). 예전 화면에서 눌러도 반대로 바뀌지 않게 해요. */
export async function toggleReaction(type: "diary" | "prayer", targetId: string, want?: boolean) {
  const { user, me, partner, supabase } = await getPeople();
  const { data: existing, error: unread } = await supabase
    .from("reactions")
    .select("id")
    .eq("target_type", type)
    .eq("target_id", targetId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (unread) throw new Error("저장하지 못했어요.");
  const on = want ?? !existing;
  if (existing && !on) {
    const { error } = await supabase.from("reactions").delete().eq("id", existing.id);
    if (error) throw new Error("저장하지 못했어요.");
  } else if (!existing && on) {
    const { error } = await supabase.from("reactions").insert({ target_type: type, target_id: targetId });
    if (error) throw new Error("저장하지 못했어요.");
    notifyPartner(
      partner?.id,
      `♥ ${displayName(me)}`,
      type === "diary" ? "일기에 하트를 보냈어요" : "기도에 하트를 보냈어요",
      type === "diary" ? `/diary/${targetId}` : "/prayer",
      "heart",
    );
  }
  if (type === "prayer" && on) after(() => readNotices("prayer"));
  revalidatePath("/", "layout");
}

// ── 오늘의 질문 ────────────────────────────────────
export async function saveAnswer(formData: FormData) {
  const { user, me, partner, supabase } = await getPeople();
  const content = text(formData, "content", MAX.answer);
  if (!content) return;
  const today = todayKST();
  // 지난 질문에도 답할 수 있어요 (오늘까지만)
  const asked = text(formData, "date");
  const day = /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) && asked <= today ? asked : today;
  const { data: existing } = await supabase
    .from("answers")
    .select("id")
    .eq("question_date", day)
    .eq("user_id", user.id)
    .maybeSingle();
  if (existing) {
    const { error } = await supabase.from("answers").update({ content }).eq("id", existing.id);
    if (error) throw new Error("답을 저장하지 못했어요.");
  } else {
    const { error } = await supabase.from("answers").insert({ content, question_date: day });
    if (error) throw new Error("답을 저장하지 못했어요.");
    if (day === today) notifyPartner(partner?.id, `💭 ${josa(displayName(me), "이/가")} 오늘의 질문에 답했어요`, "답하면 서로의 답이 보여요", "/", "answer");
  }
  if (day === today) after(() => readNotices("answer"));
  revalidatePath("/", "layout");
}

// ── 데이트 기록 (위시 → 다녀왔어요) ─────────────────────
export type VisitBase = { visited_on: string | null; review: string | null; photos: string[]; rating?: number | null; again?: boolean };

export async function recordVisit(input: {
  id: string;
  visited_on: string;
  review: string;
  photos: string[];
  rating?: number | null;
  again?: boolean;
  base?: VisitBase;
}): Promise<{ gone?: boolean }> {
  const { user, supabase } = await getMe();
  const { data: prev } = await supabase.from("wishes").select("photos, kind, visited_on, review, rating, again").eq("id", input.id).maybeSingle();
  if (!prev) {
    // 그사이 상대가 이 위시를 지웠어요. 방금 올린 내 사진이 저장소에 주인 없이 남지 않게 정리해요.
    const base = new Set(input.base?.photos ?? []);
    await removePhotos(
      supabase,
      input.photos.filter((p) => typeof p === "string" && p.startsWith(`${user.id}/`) && !base.has(p)),
    );
    return { gone: true };
  }
  const visited = /^\d{4}-\d{2}-\d{2}$/.test(input.visited_on) && !Number.isNaN(Date.parse(input.visited_on)) ? input.visited_on : todayKST();
  const review = input.review.trim().slice(0, MAX.review) || null;
  const mine = input.photos.filter((p) => typeof p === "string");
  const now: string[] = prev?.photos ?? [];
  // 화면을 연 뒤에 상대가 사진·후기를 바꿨을 수 있어요. 내가 바꾼 것만 반영하고 상대가 바꾼 건 그대로 둬요.
  // (예전엔 예전 화면으로 저장하면 상대가 올린 사진이 빠지고 저장소에서도 지워졌어요)
  let photos = mine.slice(0, VISIT_PHOTOS_MAX);
  let finalReview = review;
  let finalDate = visited;
  if (input.base) {
    photos = mergePhotos(input.base.photos, mine, now);
    finalReview = mergeReview(input.base.review, review, prev.review);
    if (prev?.visited_on && input.base.visited_on && visited === input.base.visited_on) finalDate = prev.visited_on;
  }
  // 별점·또 가고 싶어요도 내가 바꾼 것만 반영해요
  const rating = typeof input.rating === "number" && Number.isInteger(input.rating) && input.rating >= 1 && input.rating <= 5 ? input.rating : null;
  const again = input.again === true;
  const finalRating = input.base && rating === (input.base.rating ?? null) ? (prev.rating ?? null) : rating;
  const finalAgain = input.base && again === (input.base.again ?? false) ? (prev.again ?? false) : again;
  const { data: saved, error } = await supabase
    .from("wishes")
    .update({
      done: true,
      done_at: new Date().toISOString(),
      visited_on: finalDate,
      review: finalReview,
      photos,
      rating: finalRating,
      again: finalAgain,
    })
    .eq("id", input.id)
    .select("id");
  if (error) throw new Error("저장하지 못했어요.");
  if (!saved?.length) {
    // 읽은 직후 지워졌어요: 내가 새로 올린 사진만 정리
    const had = new Set(now);
    await removePhotos(supabase, mine.filter((p) => p.startsWith(`${user.id}/`) && !had.has(p)));
    return { gone: true };
  }
  // 빠진 사진만 저장소에서 지워요. 내가 새로 올렸다가 장수가 넘어 못 들어간 사진도 정리해요.
  await cleanupRemovedPhotos(supabase, [...now, ...mine], photos);
  revalidatePath("/wish");
  redirect(`/wish?kind=${prev?.kind ?? "place"}`);
}

/**
 * 사진을 올려 놓고 저장하지 않고 나가면, 그 사진이 저장소에 주인 없이 남아요.
 * 내가 올린 사진 중 어디에도(위시·일기·의견) 쓰이지 않은 것만 지워요.
 */
export async function discardUploads(paths: string[]) {
  const { user, supabase } = await getMe();
  const mine = (Array.isArray(paths) ? paths : [])
    .filter((p): p is string => typeof p === "string" && p.startsWith(`${user.id}/`) && !p.includes(".."))
    .slice(0, 12);
  if (!mine.length) return;
  const [w, d, f] = await Promise.all([
    supabase.from("wishes").select("photos").overlaps("photos", mine),
    supabase.from("diaries").select("photos").overlaps("photos", mine),
    supabase.from("feedback").select("photos").overlaps("photos", mine),
  ]);
  // 확인하지 못하면 지우지 않아요
  if (w.error || d.error || f.error) return;
  const used = new Set([...(w.data ?? []), ...(d.data ?? []), ...(f.data ?? [])].flatMap((r) => (r.photos as string[] | null) ?? []));
  await removePhotos(supabase, mine.filter((p) => !used.has(p)));
}

// ── 의견 보내기 ──────────────────────────────────────
const FEEDBACK_KINDS = ["idea", "bug", "review"] as const;
const FEEDBACK_STATUS = ["new", "doing", "done"] as const;

/** 내가 올린 사진만 붙일 수 있어요 */
const ownPhotos = (uid: string, photos: unknown) =>
  (Array.isArray(photos) ? photos : []).filter((p): p is string => typeof p === "string" && p.startsWith(`${uid}/`)).slice(0, 3);

/** 의견은 운영자에게만 가요. 앱 안 알림은 DB가 남기고, 여기서는 휴대폰 알림만 보내요. */
export async function addFeedback(input: { kind: string; content: string; photos: string[] }) {
  const { user, me, supabase } = await getPeople();
  const content = String(input.content ?? "").trim().slice(0, 2000);
  if (!content) throw new Error("내용을 적어 주세요.");
  const kind = FEEDBACK_KINDS.includes(input.kind as (typeof FEEDBACK_KINDS)[number]) ? input.kind : "idea";
  const { error } = await supabase.from("feedback").insert({ kind, content, photos: ownPhotos(user.id, input.photos) });
  if (error) throw new Error("보내지 못했어요.");
  after(async () => {
    const { data } = (await createAdminClient()?.from("operators").select("user_id").neq("user_id", user.id)) ?? {};
    await sendPush((data ?? []).map((o) => o.user_id), { title: `💌 ${displayName(me)}님의 의견`, body: content.slice(0, 80), url: "/operator", tag: "feedback" });
  });
  revalidatePath("/feedback");
}

/** 운영자: 상태 바꾸기 (접수됨 / 고치는 중 / 반영 완료) + 반영 완료 때 한 줄 답장. 운영자가 아니면 DB가 막아요. */
export async function updateFeedback(formData: FormData) {
  const { user, supabase } = await getMe();
  const id = text(formData, "id");
  const status = text(formData, "status");
  if (!id || !FEEDBACK_STATUS.includes(status as (typeof FEEDBACK_STATUS)[number])) return;
  const reply = text(formData, "reply", 500) || null;
  const { data, error } = await supabase
    .from("feedback")
    .update({ status, reply: status === "done" ? reply : null, done_at: status === "done" ? new Date().toISOString() : null })
    .eq("id", id)
    .select("author_id, content")
    .maybeSingle();
  if (error) throw new Error("바꾸지 못했어요.");
  if (status === "done" && data && data.author_id !== user.id) {
    after(() => sendPush([data.author_id], { title: "✅ 보낸 의견이 반영됐어요", body: reply ?? data.content.slice(0, 80), url: "/feedback", tag: "feedback" }));
  }
  revalidatePath("/operator");
}

/** 운영자: 앱 설정 바꾸기. 보낸 칸만 바꾸고, 운영자가 아니면 DB가 막아요. */
export async function saveAppConfig(formData: FormData) {
  const { supabase } = await getMe();
  const patch: Record<string, unknown> = {};
  const limit = formData.get("limit");
  if (limit !== null) {
    const n = Number(limit);
    if (limit !== "none" && !(Number.isInteger(n) && n >= 0 && n <= 100000 && String(limit).trim())) throw new Error("숫자로 적어 주세요.");
    patch.signup_limit = limit === "none" ? null : n;
  }
  if (formData.has("email_ready")) patch.email_ready = formData.get("email_ready") === "1";
  for (const [k, max] of [["contact_name", 50], ["contact_email", 200], ["mail_company", 50]] as const) if (formData.has(k)) patch[k] = text(formData, k, max);
  const { error } = await supabase.rpc("save_app_config", { patch });
  if (error) throw new Error("저장하지 못했어요.");
  revalidatePath("/operator");
}

/** 운영자: 메일 연결이 됐는지 내 이메일로 비밀번호 번호를 보내 봐요 */
export async function sendTestMail(): Promise<string> {
  const { user, supabase } = await getMe();
  const { data: ok } = await supabase.rpc("is_operator");
  if (!ok) return "운영자만 보낼 수 있어요.";
  const { error } = await supabase.auth.resetPasswordForEmail(user.email);
  if (error?.status === 429) return "방금 보냈어요. 1분쯤 뒤에 다시 눌러 주세요.";
  return error ? `보내지 못했어요. Supabase의 메일 설정을 확인해 주세요. (${error.code ?? error.message})` : `${user.email}로 보냈어요. 메일에 번호가 적혀 있는지 확인해 주세요.`;
}

export async function deleteFeedback(formData: FormData) {
  const { user, supabase } = await getMe();
  const { data, error } = await supabase.from("feedback").delete().eq("id", text(formData, "id")).eq("author_id", user.id).select("photos");
  if (error) throw new Error("삭제하지 못했어요.");
  await removePhotos(supabase, (data ?? []).flatMap((f) => f.photos ?? []));
  revalidatePath("/feedback");
}

// ── 상대방 노트 (보여주기로 고른 것 말고는 나만 봐요) ───────────────────────────
// 상대에게 알림(notifyPartner)을 보내지 않아요. 노트를 쓴다는 것도 알 수 없어야 해요.
type NoteInput = { kind: string; label?: string; content: string };
/** pill: 화면에서 "짧은 단어" 형식이라 한 줄에 하나씩 나눠 담는지 (예전 화면은 안 보내요) */
type NewNotes = NoteInput & { pill?: boolean; show?: boolean };
export type NoteResult = { ok: boolean; reason?: "gone" | "stale" | "failed" };

const noteLabel = (label: unknown) => (typeof label === "string" ? label.trim().slice(0, NOTE_LABEL_MAX) || null : null);

/** 휴대폰 알림과 알림함에는 노트 내용을 넣지 않아요 */
const notifyShown = (to: string) => notifyPartner(to, "💌 나에 대한 노트를 보여줬어요", "노트에서 확인해 보세요", "/note/me", "note");

export async function addNotes(input: NewNotes): Promise<NoteResult> {
  const { user, partner, supabase } = await getPeople();
  const { kind } = input;
  const show = input.show === true;
  if (!isNoteKind(kind) || (show && !partner)) return { ok: false, reason: "failed" };
  const pill = typeof input.pill === "boolean" ? input.pill : defaultForm(kind) === "pill";
  const items = splitNote(pill ? "pill" : "text", String(input.content ?? ""));
  if (items.length === 0 || items.length > NOTE_BATCH_MAX) return { ok: false, reason: "failed" };
  // 한꺼번에 담아도 적은 순서가 남게 순서 값을 조금씩 다르게 해요 (새것이 위, 그 안에서는 첫 줄이 위)
  const now = Date.now();
  const { error } = await supabase.from("partner_notes").insert(
    items.map((content, i) => ({
      author_id: user.id,
      kind,
      label: noteLabel(input.label),
      content,
      sort: (now + items.length - 1 - i) / 1000,
      ...(show && { shown_to: partner!.id, shown_at: new Date(now).toISOString() }),
    })),
  );
  if (error) return { ok: false, reason: "failed" };
  if (show) notifyShown(partner!.id);
  revalidatePath("/note");
  return { ok: true };
}

/**
 * base는 고치기 창을 열 때의 updated_at. 다른 기기에서 먼저 고쳤으면 덮어쓰지 않아요.
 * show는 보여주기를 바꿨을 때만 보내요. 글과 한 번에 저장해서, 감추며 고친 글이 잠깐이라도 보이지 않아요.
 */
export async function updateNote(id: string, base: string, input: NoteInput & { show?: boolean }): Promise<NoteResult> {
  const { user, partner, supabase } = await getPeople();
  const content = String(input.content ?? "").trim().slice(0, NOTE_MAX);
  if (!content || !isNoteKind(input.kind) || (input.show === true && !partner)) return { ok: false, reason: "failed" };
  const now = new Date().toISOString();
  const { show } = input;
  const shown = show === true ? { shown_to: partner!.id, shown_at: now } : show === false ? { shown_to: null, shown_at: null } : {};
  const { data, error } = await supabase
    .from("partner_notes")
    .update({ kind: input.kind, label: noteLabel(input.label), content, updated_at: now, ...shown })
    .eq("id", String(id))
    .eq("author_id", user.id)
    .eq("updated_at", String(base))
    .select("id");
  if (error) return { ok: false, reason: "failed" };
  revalidatePath("/note");
  if (data.length > 0) {
    if (show === true) notifyShown(partner!.id);
    if (show === false) await clearShownNotices(user.id);
    return { ok: true };
  }
  const { data: still } = await supabase.from("partner_notes").select("id").eq("id", String(id)).maybeSingle();
  return { ok: false, reason: still ? "stale" : "gone" };
}

/** 고른 노트를 한꺼번에 보여주거나 나만 보기로 돌려요. 이미 그 상태인 노트는 건드리지 않고, 몇 개든 알림은 한 번만 가요. */
export async function showNotes(ids: string[], show: boolean): Promise<NoteResult> {
  const { user, partner, supabase } = await getPeople();
  const list = Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === "string"))].slice(0, 1000) : [];
  if (list.length === 0 || typeof show !== "boolean" || (show && !partner)) return { ok: false, reason: "failed" };
  const next = show ? { shown_to: partner!.id, shown_at: new Date().toISOString() } : { shown_to: null, shown_at: null };
  let changed = 0;
  let failed = false;
  // 번호가 주소에 실려 가서, 너무 길어지지 않게 나눠 보내요
  for (let i = 0; i < list.length && !failed; i += 100) {
    const { data: now, error: unread } = await supabase.from("partner_notes").select("id, shown_to").eq("author_id", user.id).in("id", list.slice(i, i + 100));
    const turn = (now ?? []).filter((n) => (show ? n.shown_to !== partner!.id : n.shown_to !== null)).map((n) => n.id);
    if (unread) failed = true;
    if (turn.length === 0) continue;
    const { data, error } = await supabase.from("partner_notes").update(next).eq("author_id", user.id).in("id", turn).select("id");
    failed = !!error;
    changed += data?.length ?? 0;
  }
  if (changed > 0) {
    if (show) notifyShown(partner!.id);
    else await clearShownNotices(user.id);
    revalidatePath("/note");
  }
  return failed ? { ok: false, reason: "failed" } : { ok: true };
}

/** 고정, 해줬어요 표시. 누른 뒤의 값을 받아요. */
export async function markNote(id: string, mark: { pinned?: boolean; done?: boolean }): Promise<NoteResult> {
  const { user, supabase } = await getMe();
  const patch: { pinned?: boolean; done_at?: string | null } = {};
  if (typeof mark.pinned === "boolean") patch.pinned = mark.pinned;
  if (typeof mark.done === "boolean") patch.done_at = mark.done ? new Date().toISOString() : null;
  if (Object.keys(patch).length === 0) return { ok: false, reason: "failed" };
  const { error } = await supabase.from("partner_notes").update(patch).eq("id", String(id)).eq("author_id", user.id);
  if (error) return { ok: false, reason: "failed" };
  revalidatePath("/note");
  return { ok: true };
}

/** 꾹 눌러 옮긴 순서. 한 분류의 노트 번호를 위에서부터 받아요. */
export async function reorderNotes(ids: string[]): Promise<NoteResult> {
  const { supabase } = await getMe();
  const list = [...new Set(ids.filter((id) => typeof id === "string"))].slice(0, 1000);
  if (list.length < 2) return { ok: false, reason: "failed" };
  const { error } = await supabase.rpc("reorder_partner_notes", { ids: list });
  if (error) return { ok: false, reason: "failed" };
  revalidatePath("/note");
  return { ok: true };
}

export async function deleteNote(id: string): Promise<NoteResult> {
  const { user, supabase } = await getMe();
  const { error } = await supabase.from("partner_notes").delete().eq("id", String(id)).eq("author_id", user.id);
  if (error) return { ok: false, reason: "failed" };
  await clearShownNotices(user.id);
  revalidatePath("/note");
  return { ok: true };
}

/** 보여주는 노트가 하나도 안 남으면, 상대 알림함의 "보여줬어요"도 지워요 (열어 봐도 없으니까요) */
async function clearShownNotices(from: string) {
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("partner_notes").select("id").eq("author_id", from).not("shown_to", "is", null).limit(1);
  if (error || data.length > 0) return;
  const { error: failed } = (await createAdminClient()?.from("notices").delete().eq("from_id", from).eq("url", "/note/me")) ?? {};
  if (failed) console.error("notices", failed.message);
}

/** 받은 노트가 없을 때 "나에 대해 알려줘". 하루 한 번만 알림이 가요. */
export async function askAboutMe(): Promise<{ ok: boolean }> {
  const { user, me, partner } = await getPeople();
  if (!partner) return { ok: false };
  // 다른 기기에서 이미 보냈어도 보낸 것으로 보여 줘요
  const asked = await askedToday(user.id, partner.id);
  if (asked !== false) return { ok: asked === true };
  notifyPartner(partner.id, `💌 ${josa(displayName(me), "이/가")} 자기에 대해 알려달래요`, "노트에 적고 보여주기를 켜면 상대가 볼 수 있어요", "/note", ASK_TAG);
  return { ok: true };
}

/** 상대가 보여준 노트에 답해요. answer가 null이면 답을 거둬요. base는 화면에서 본 글의 updated_at */
export async function answerNote(id: string, base: string, answer: AnswerKey | null, memo: string): Promise<NoteResult> {
  const { partner, supabase } = await getPeople();
  if (answer !== null && !Object.hasOwn(NOTE_ANSWERS, answer)) return { ok: false, reason: "failed" };
  const say = String(memo ?? "").trim().slice(0, MAX.noteMemo);
  const { data, error } = await supabase.rpc("answer_note", { note: String(id), base: String(base), ans: answer, say });
  if (error) return { ok: false, reason: "failed" };
  if (data === "new") notifyPartner(partner?.id, "📝 내 노트에 답했어요", "노트에서 확인해 보세요", "/note", "note-answer");
  revalidatePath("/note/me");
  return data === "gone" || data === "stale" ? { ok: false, reason: data } : { ok: true };
}

/** 분류의 이름·형식·순서·숨김. base는 화면을 열 때의 updated_at (저장한 적이 없으면 null). */
export async function saveNoteKinds(base: string | null, input: KindItem[]): Promise<NoteResult> {
  const { user, supabase } = await getMe();
  const kinds = cleanKinds(input);
  if (!kinds.some((k) => !k.hidden)) return { ok: false, reason: "failed" };
  if (base === null) {
    const { error } = await supabase.from("note_settings").insert({ author_id: user.id, kinds });
    // 23505: 다른 기기에서 먼저 저장했어요
    if (error) return { ok: false, reason: error.code === "23505" ? "stale" : "failed" };
  } else {
    const { data, error } = await supabase
      .from("note_settings")
      .update({ kinds, updated_at: new Date().toISOString() })
      .eq("author_id", user.id)
      .eq("updated_at", String(base))
      .select("author_id");
    if (error) return { ok: false, reason: "failed" };
    if (data.length === 0) return { ok: false, reason: "stale" };
  }
  revalidatePath("/note");
  return { ok: true };
}

/** 옮기지 못했을 때: 그 사이 지워졌는지(이미 옮겼는지), 고쳐졌는지 알려 줘요 */
async function whyNotMoved(id: string): Promise<NoteResult> {
  const { supabase } = await getMe();
  const { data: still } = await supabase.from("partner_notes").select("id").eq("id", id).maybeSingle();
  revalidatePath("/note");
  return { ok: false, reason: still ? "stale" : "gone" };
}

/** 노트를 위시로 옮겨요. 이때부터 상대에게 보이니까 위시 추가와 똑같이 알림도 가요. */
export async function moveNoteToWish(
  id: string,
  base: string,
  wish: { kind: "place" | "food"; title: string; url: string; memo: string; trip: boolean },
): Promise<NoteResult> {
  const { me, partner, supabase } = await getPeople();
  const { kind } = wish;
  const title = String(wish.title ?? "").trim();
  const memo = String(wish.memo ?? "").trim();
  // 잘라서 담으면 노트가 지워지며 글을 잃어버리니까, 길면 옮기지 않아요
  if ((kind !== "place" && kind !== "food") || !title || title.length > MAX.title || memo.length > MAX.memo) return { ok: false, reason: "failed" };
  const { data, error } = await supabase.rpc("move_note_to_wish", {
    note_id: String(id),
    base: String(base),
    w_kind: kind,
    w_title: title,
    w_url: normalizeUrl(String(wish.url ?? "")),
    w_memo: memo || null,
    w_trip: kind === "place" && wish.trip === true,
  });
  if (error) return { ok: false, reason: "failed" };
  if (!data) return whyNotMoved(String(id));
  const k = WISH_KINDS[kind];
  notifyPartner(partner?.id, `${k.emoji} ${k.label} 추가 (${displayName(me)})`, title, `/wish?kind=${kind}`, `wish-${kind}`);
  revalidatePath("/note");
  revalidatePath("/wish");
  return { ok: true };
}

/** 노트를 임시저장 일기로 옮겨요. 일기를 직접 올리기 전에는 상대에게 보이지 않아요. */
export async function moveNoteToDiary(id: string, base: string): Promise<NoteResult & { diaryId?: string }> {
  const { supabase } = await getMe();
  const { data, error } = await supabase.rpc("move_note_to_diary", { note_id: String(id), base: String(base) });
  if (error) return { ok: false, reason: "failed" };
  if (!data) return whyNotMoved(String(id));
  revalidatePath("/note");
  revalidatePath("/diary");
  return { ok: true, diaryId: String(data) };
}

// ── 데이트·여행 일정표 ──────────────────────────────────
export type PlanResult = { ok: boolean; reason?: "gone" | "stale" | "failed" };

const planDays = (n: unknown) => (Number.isInteger(n) ? Math.min(Math.max(Number(n), 1), PLAN_MAX.days) : 1);

/** 새 일정표를 담아요. id는 화면에서 정해서, 응답이 끊겨 다시 눌러도 두 개가 생기지 않아요. */
export async function addPlan(input: { id: string; title: string; startOn: string; days: number; items: PlanItem[]; wishId?: string | null }): Promise<PlanResult & { id?: string }> {
  const { me, partner, supabase } = await getPeople();
  const title = String(input.title ?? "").trim().slice(0, PLAN_MAX.title).toWellFormed();
  const items = cleanItems(input.items);
  if (!title || (input.items?.length ?? 0) > PLAN_MAX.items) return { ok: false, reason: "failed" };
  const { data, error } = await supabase
    .from("plans")
    .insert({
      id: String(input.id),
      title,
      start_on: isDate(input.startOn) ? input.startOn : null,
      days: Math.max(planDays(input.days), ...items.map((i) => i.day)),
      wish_id: input.wishId || null,
      items,
    })
    .select("id")
    .single();
  // 23505: 아까 저장은 됐는데 응답만 못 받았던 거예요
  if (error) return error.code === "23505" ? { ok: true, id: String(input.id) } : { ok: false, reason: "failed" };
  notifyPartner(partner?.id, `🗓 새 일정 (${displayName(me)})`, title, `/plan/${data.id}`, "plan");
  refreshWishAndPlan();
  return { ok: true, id: data.id };
}

/** 이름·날짜·기간. 바꾼 칸만 받아서, 그 사이 상대가 고친 다른 칸을 되돌리지 않아요. */
export async function updatePlan(id: string, input: { title?: string; startOn?: string | null; days?: number }): Promise<PlanResult> {
  const { supabase } = await getMe();
  const patch: { title?: string; start_on?: string | null; days?: number } = {};
  if (input.title !== undefined) patch.title = String(input.title).trim().slice(0, PLAN_MAX.title).toWellFormed();
  if (patch.title === "") return { ok: false, reason: "failed" };
  if (input.startOn !== undefined) patch.start_on = isDate(input.startOn) ? input.startOn : null;
  if (input.days !== undefined) patch.days = planDays(input.days);
  if (Object.keys(patch).length === 0) return { ok: true };
  const { data, error } = await supabase
    .from("plans")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", String(id))
    .select("id");
  if (error) return { ok: false, reason: "failed" };
  refreshWishAndPlan();
  return data.length > 0 ? { ok: true } : { ok: false, reason: "gone" };
}

/** base는 고치기 시작할 때 본 목록. 내가 바꾼 것만 지금 목록에 얹어서, 둘이 같이 고쳐도 서로 지우지 않아요. */
export async function savePlanItems(id: string, base: PlanItem[], next: PlanItem[], days?: number): Promise<PlanResult> {
  const { supabase } = await getMe();
  const [b, n] = [cleanItems(base), cleanItems(next)];
  for (let i = 0; i < 4; i++) {
    const { data: now, error } = await supabase.from("plans").select("items, days, updated_at").eq("id", String(id)).maybeSingle();
    if (error) return { ok: false, reason: "failed" };
    if (!now) return { ok: false, reason: "gone" };
    const items = mergeItems(b, n, cleanItems(now.items));
    if (!items) {
      refreshWishAndPlan();
      return { ok: false, reason: "stale" };
    }
    if (items.length > PLAN_MAX.items) return { ok: false, reason: "failed" };
    const { data, error: failed } = await supabase
      .from("plans")
      .update({ items, days: Math.max(now.days, planDays(days), ...items.map((x) => x.day)), updated_at: new Date().toISOString() })
      .eq("id", String(id))
      .eq("updated_at", now.updated_at)
      .select("id");
    if (failed) return { ok: false, reason: "failed" };
    if (data.length > 0) {
      refreshWishAndPlan();
      return { ok: true };
    }
    // 읽고 쓰는 사이에 상대가 저장했으면 새 목록으로 다시 합쳐요
  }
  return { ok: false, reason: "failed" };
}

/** 후보 장소에서 내가 고른 곳만 바꿔요 (null이면 풀기). 둘이 동시에 골라도 서로 지우지 않아요. */
export async function votePlan(id: string, itemId: string, place: string | null): Promise<PlanResult> {
  const { me, supabase } = await getPeople();
  for (let i = 0; i < 4; i++) {
    const { data: now, error } = await supabase.from("plans").select("items, updated_at").eq("id", String(id)).maybeSingle();
    if (error) return { ok: false, reason: "failed" };
    if (!now) return { ok: false, reason: "gone" };
    const items = cleanItems(now.items);
    const item = items.find((x) => x.id === itemId);
    if (!item || (place !== null && !item.picks.includes(place))) {
      refreshWishAndPlan();
      return { ok: false, reason: "stale" };
    }
    if ((item.votes[me.id] ?? null) === place && !item.picked) return { ok: true };
    delete item.votes[me.id];
    if (place !== null) item.votes[me.id] = place;
    item.picked = null;
    const { data, error: failed } = await supabase
      .from("plans")
      .update({ items, updated_at: new Date().toISOString() })
      .eq("id", String(id))
      .eq("updated_at", now.updated_at)
      .select("id");
    if (failed) return { ok: false, reason: "failed" };
    if (data.length > 0) {
      refreshWishAndPlan();
      return { ok: true };
    }
  }
  return { ok: false, reason: "failed" };
}

export async function deletePlan(formData: FormData) {
  const { supabase } = await getMe();
  const { error } = await supabase.from("plans").delete().eq("id", text(formData, "id"));
  if (error) throw new Error("지우지 못했어요.");
  refreshWishAndPlan();
  redirect("/plan");
}
