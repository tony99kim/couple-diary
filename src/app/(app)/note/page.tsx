import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { todayKST } from "@/lib/time";
import { mergeKinds, promptFor, type NoteAnswer, type PartnerNote, type ReceivedNote } from "@/lib/notes";
import { NoteBook } from "@/components/note-book";
import { Empty, Loading, PageHeader } from "@/components/ui";

export default function NotePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { user, partner, supabase } = await getPeople();
  const name = displayName(partner);
  const [{ data, error }, settings, received] = await Promise.all([
    supabase
      .from("partner_notes")
      .select("id, kind, label, content, pinned, done_at, shown_to, created_at, updated_at, note_answers(answerer_id, answer, memo)")
      .eq("author_id", user.id)
      .order("pinned", { ascending: false })
      .order("sort", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("note_settings").select("kinds, updated_at").eq("author_id", user.id).maybeSingle(),
    // 상대의 노트는 표를 직접 읽지 못하고, 나에게 보여준 것만 이 함수가 돌려줘요
    supabase.rpc("received_notes"),
  ]);
  const notes: PartnerNote[] = (data ?? []).map(({ shown_to, note_answers, ...n }) => ({
    ...n,
    shown: !!partner && shown_to === partner.id,
    answer: ((note_answers.find((a) => a.answerer_id === partner?.id) ?? null) as NoteAnswer | null),
  }));
  const told = (received.data ?? []) as ReceivedNote[];
  const kinds = mergeKinds(
    settings.data?.kinds,
    notes.map((n) => n.kind),
  );
  const visible = kinds.filter((k) => !k.hidden).map((k) => k.key);

  return (
    <>
      <PageHeader subtitle={partner ? "내가 적는" : "🔒 나만 보는"} title={`${name} 노트`} />
      {error || settings.error ? (
        <Empty emoji="🌙" title="노트를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      ) : (
        <NoteBook
          notes={notes}
          kinds={kinds}
          kindsBase={settings.data?.updated_at ?? null}
          userId={user.id}
          partnerName={name}
          linked={!!partner}
          received={{ all: told.length, waiting: told.filter((n) => !n.answer).length }}
          prompt={promptFor(todayKST(), name, visible)}
        />
      )}
    </>
  );
}
