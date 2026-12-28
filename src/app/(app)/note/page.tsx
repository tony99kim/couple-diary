import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { todayKST } from "@/lib/time";
import { mergeKinds, promptFor, type PartnerNote } from "@/lib/notes";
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
  const [{ data, error }, settings] = await Promise.all([
    supabase
      .from("partner_notes")
      .select("id, kind, label, content, pinned, done_at, created_at, updated_at")
      .eq("author_id", user.id)
      .order("pinned", { ascending: false })
      .order("sort", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("note_settings").select("kinds, updated_at").eq("author_id", user.id).maybeSingle(),
  ]);
  const notes = (data ?? []) as PartnerNote[];
  const kinds = mergeKinds(
    settings.data?.kinds,
    notes.map((n) => n.kind),
  );
  const visible = kinds.filter((k) => !k.hidden).map((k) => k.key);

  return (
    <>
      <PageHeader subtitle="🔒 나만 보는" title={`${name} 노트`} />
      {error || settings.error ? (
        <Empty emoji="🌙" title="노트를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      ) : (
        <NoteBook notes={notes} kinds={kinds} kindsBase={settings.data?.updated_at ?? null} userId={user.id} partnerName={name} prompt={promptFor(todayKST(), name, visible)} />
      )}
    </>
  );
}
