import { getPeople, displayName } from "@/lib/data";
import { readAll } from "@/lib/supabase/admin";
import type { Backup } from "@/lib/backup";
import { mergeKinds } from "@/lib/notes";
import { cleanItems, planPeople, planToText } from "@/lib/plan";
import { questionFor } from "@/lib/questions";
import { formatDateTime, todayKST } from "@/lib/time";
import { getWishTabs } from "@/lib/wish-tabs";
import { isBuiltinWishKind, wishMeta } from "@/lib/wish";

/**
 * 기록 내려받기에 넣을 글. 로그인한 사람의 권한으로 읽어서, 화면에서 볼 수 있는 것만 나와요.
 * only_me=1이면 나만 보기 일기와 내 노트도 넣어요. 월경 기록은 민감해서 넣지 않아요.
 */
export async function GET(req: Request) {
  const { user, me, partner, supabase } = await getPeople();
  const onlyMe = new URL(req.url).searchParams.get("only_me") === "1";
  const nameOf = (id: string) => (id === user.id ? displayName(me) : displayName(partner));
  const none = Promise.resolve({ data: [], error: null });

  const [diaries, comments, prayers, answers, wishes, plans, notes, settings, tabs] = await Promise.all([
    readAll((a, b) => {
      const q = supabase.from("diaries").select("id, title, content, author_id, is_private, photos, created_at").eq("is_draft", false);
      return (onlyMe ? q : q.eq("is_private", false)).order("created_at").order("id").range(a, b);
    }),
    readAll((a, b) => supabase.from("comments").select("diary_id, author_id, content, created_at").order("created_at").order("id").range(a, b)),
    readAll((a, b) => supabase.from("prayers").select("author_id, content, for_date").order("for_date").order("id").range(a, b)),
    readAll((a, b) => supabase.from("answers").select("user_id, content, question_date").order("question_date").order("id").range(a, b)),
    readAll((a, b) => supabase.from("wishes").select("kind, title, author_id, memo, url, area, done, visited_on, rating, review, photos").order("created_at").order("id").range(a, b)),
    readAll((a, b) => supabase.from("plans").select("title, start_on, days, items").order("created_at").order("id").range(a, b)),
    onlyMe ? readAll((a, b) => supabase.from("partner_notes").select("kind, label, content").eq("author_id", user.id).order("created_at").order("id").range(a, b)) : none,
    onlyMe ? supabase.from("note_settings").select("kinds").eq("author_id", user.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    getWishTabs(),
  ]);
  // 하나라도 못 읽었으면 빠진 채로 내려받지 않게 해요
  if ([diaries, comments, prayers, answers, wishes, plans, notes, settings].some((r) => r.error)) return Response.json({ error: "read failed" }, { status: 500 });

  const kinds = mergeKinds(settings.data?.kinds, notes.data!.map((n) => n.kind));
  const people = [me, ...(partner ? [partner] : [])].map((p) => ({ id: p.id, name: displayName(p) }));
  const backup: Backup = {
    made: todayKST(),
    diaries: diaries.data!.map((d) => ({
      date: todayKST(new Date(d.created_at)),
      by: nameOf(d.author_id),
      title: d.title,
      content: d.content,
      only_me: d.is_private,
      photos: d.photos ?? [],
      comments: comments.data!.filter((c) => c.diary_id === d.id).map((c) => ({ by: nameOf(c.author_id), at: formatDateTime(c.created_at), content: c.content })),
    })),
    prayers: prayers.data!.map((p) => ({ date: p.for_date, by: nameOf(p.author_id), content: p.content })),
    answers: answers.data!.map((a) => ({ date: a.question_date, question: questionFor(a.question_date), by: nameOf(a.user_id), content: a.content })),
    wishes: wishes.data!.map(({ author_id, photos, kind, ...w }) => ({ ...w, by: nameOf(author_id), photos: photos ?? [], kind: wishMeta(kind, isBuiltinWishKind(kind) ? [] : tabs.custom)?.label ?? "위시" })),
    plans: plans.data!.map((p) => {
      const items = cleanItems(p.items);
      return { title: p.title, date: p.start_on, text: planToText(items, p.days, planPeople(people, items)) };
    }),
    notes: notes.data!.map((n) => ({ kind: kinds.find((k) => k.key === n.kind)?.label ?? "노트", label: n.label, content: n.content })),
  };
  return Response.json(backup, { headers: { "Cache-Control": "private, no-store" } });
}
