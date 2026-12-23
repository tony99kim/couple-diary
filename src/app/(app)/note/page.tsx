import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { todayKST } from "@/lib/time";
import { promptFor, type PartnerNote } from "@/lib/notes";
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
  const { data, error } = await supabase
    .from("partner_notes")
    .select("id, kind, label, content, pinned, done_at, created_at, updated_at")
    .eq("author_id", user.id)
    .order("pinned", { ascending: false })
    .order("sort", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1000);

  return (
    <>
      <PageHeader subtitle="🔒 나만 보는" title={`${name} 노트`} />
      {error ? (
        <Empty emoji="🌙" title="노트를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      ) : (
        <NoteBook notes={(data ?? []) as PartnerNote[]} userId={user.id} prompt={promptFor(todayKST(), name)} />
      )}
    </>
  );
}
