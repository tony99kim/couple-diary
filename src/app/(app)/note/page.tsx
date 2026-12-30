import { Suspense } from "react";
import { getDotLines, getDots, getPeople, displayName } from "@/lib/data";
import { mergeKinds, waitingCount, type NoteAnswer, type PartnerNote, type ReceivedNote } from "@/lib/notes";
import { NoteBook } from "@/components/note-book";
import { Empty, Loading, PageHeader } from "@/components/ui";

// 하단 메뉴를 오갈 때 30초 안에 본 화면은 기다리지 않고 바로 보여 줘요. 저장하거나 상대가 바꾸면 바로 새로 불러와요 (live-refresh.tsx).
export const unstable_dynamicStaleTime = 30;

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
  const [{ data, error }, settings, received, dots, dotLines] = await Promise.all([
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
    getDots(),
    getDotLines(),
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

  if (error || settings.error)
    return (
      <>
        <PageHeader title="노트" />
        <Empty emoji="🌙" title="노트를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      </>
    );
  return (
    <NoteBook
      notes={notes}
      kinds={kinds}
      kindsBase={settings.data?.updated_at ?? null}
      userId={user.id}
      partnerName={name}
      linked={!!partner}
      spoken={dots.mine && dotLines.map((l) => l.text)}
      waiting={waitingCount(told)}
    />
  );
}
