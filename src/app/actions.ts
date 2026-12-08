"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getPeople, displayName } from "@/lib/data";
import { sendPush } from "@/lib/push";
import { todayKST } from "@/lib/time";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

function notifyPartner(partnerId: string | undefined, title: string, body: string, url: string) {
  if (!partnerId) return;
  after(() => sendPush([partnerId], { title, body, url }));
}

// ── 일기 ──────────────────────────────────────────
export async function createDiary(formData: FormData) {
  const { me, partner, supabase } = await getPeople();
  const title = text(formData, "title") || null;
  const content = text(formData, "content");
  const isPrivate = formData.get("is_private") === "on";
  if (!content) return;

  const { data, error } = await supabase
    .from("diaries")
    .insert({ title, content, is_private: isPrivate })
    .select("id")
    .single();
  if (error) throw new Error("일기를 저장하지 못했어요.");

  if (!isPrivate) {
    notifyPartner(partner?.id, `📔 ${displayName(me)}의 새 일기`, title ?? content.slice(0, 40), `/diary/${data.id}`);
  }
  revalidatePath("/", "layout");
  redirect(`/diary/${data.id}`);
}

export async function updateDiary(formData: FormData) {
  const { supabase } = await getPeople();
  const id = text(formData, "id");
  const content = text(formData, "content");
  if (!content) return;
  await supabase
    .from("diaries")
    .update({
      title: text(formData, "title") || null,
      content,
      is_private: formData.get("is_private") === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  revalidatePath("/", "layout");
  redirect(`/diary/${id}`);
}

export async function deleteDiary(formData: FormData) {
  const { supabase } = await getPeople();
  await supabase.from("diaries").delete().eq("id", text(formData, "id"));
  revalidatePath("/", "layout");
  redirect("/diary");
}

export async function addComment(formData: FormData) {
  const { me, partner, supabase } = await getPeople();
  const diaryId = text(formData, "diary_id");
  const content = text(formData, "content");
  if (!content) return;
  await supabase.from("comments").insert({ diary_id: diaryId, content });
  notifyPartner(partner?.id, `💬 ${displayName(me)}의 댓글`, content.slice(0, 60), `/diary/${diaryId}`);
  revalidatePath(`/diary/${diaryId}`);
}

export async function deleteComment(formData: FormData) {
  const { supabase } = await getPeople();
  await supabase.from("comments").delete().eq("id", text(formData, "id"));
  revalidatePath(`/diary/${text(formData, "diary_id")}`);
}

// ── 기도 한 줄 ─────────────────────────────────────
export async function savePrayer(formData: FormData) {
  const { user, me, partner, supabase } = await getPeople();
  const content = text(formData, "content");
  if (!content) return;
  const today = todayKST();
  const { data: existing } = await supabase
    .from("prayers")
    .select("id")
    .eq("author_id", user.id)
    .eq("for_date", today)
    .maybeSingle();

  if (existing) {
    await supabase.from("prayers").update({ content }).eq("id", existing.id);
  } else {
    await supabase.from("prayers").insert({ content, for_date: today });
    notifyPartner(partner?.id, `🙏 ${displayName(me)}의 오늘 기도`, content.slice(0, 80), "/");
  }
  revalidatePath("/", "layout");
}

// ── 지금 내 마음 ────────────────────────────────────
export async function saveMood(formData: FormData) {
  const { user, me, partner, supabase } = await getPeople();
  const mood_emoji = text(formData, "mood_emoji") || null;
  const mood_text = text(formData, "mood_text") || null;
  await supabase
    .from("profiles")
    .update({ mood_emoji, mood_text, mood_updated_at: new Date().toISOString() })
    .eq("id", user.id);
  notifyPartner(
    partner?.id,
    `${mood_emoji ?? "🌤️"} ${displayName(me)}의 지금 마음`,
    mood_text ?? "기분을 바꿨어요",
    "/",
  );
  revalidatePath("/", "layout");
}

// ── 위시리스트 ─────────────────────────────────────
const KINDS = ["place", "food", "gift", "like"] as const;

export async function addWish(formData: FormData) {
  const { me, partner, supabase } = await getPeople();
  const kind = text(formData, "kind");
  const title = text(formData, "title");
  if (!title || !KINDS.includes(kind as (typeof KINDS)[number])) return;
  const url = text(formData, "url") || null;
  await supabase.from("wishes").insert({ kind, title, url, memo: text(formData, "memo") || null });

  const label = { place: "📍 가고 싶은 곳", food: "🍜 먹고 싶은 것", gift: "🎁 받고 싶은 선물", like: "💗 좋아하는 것" }[kind];
  notifyPartner(partner?.id, `${label} 추가 (${displayName(me)})`, title, `/wish?kind=${kind}`);
  revalidatePath("/wish");
}

export async function toggleWish(formData: FormData) {
  const { supabase } = await getPeople();
  const done = formData.get("done") === "true";
  await supabase
    .from("wishes")
    .update({ done: !done, done_at: !done ? new Date().toISOString() : null })
    .eq("id", text(formData, "id"));
  revalidatePath("/wish");
}

export async function deleteWish(formData: FormData) {
  const { supabase } = await getPeople();
  await supabase.from("wishes").delete().eq("id", text(formData, "id"));
  revalidatePath("/wish");
}

// ── 설정 ──────────────────────────────────────────
export async function saveNickname(formData: FormData) {
  const { user, supabase } = await getPeople();
  const nickname = text(formData, "nickname");
  if (!nickname) return;
  await supabase.from("profiles").update({ nickname }).eq("id", user.id);
  revalidatePath("/", "layout");
}

export async function savePushSubscription(sub: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}) {
  const { user, supabase } = await getPeople();
  await supabase.from("push_subscriptions").upsert({
    endpoint: sub.endpoint,
    user_id: user.id,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
  });
}

export async function removePushSubscription(endpoint: string) {
  const { supabase } = await getPeople();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

export async function sendTestPush() {
  const { user } = await getPeople();
  await sendPush([user.id], { title: "💌 알림 테스트", body: "알림이 잘 와요!", url: "/settings" });
}
