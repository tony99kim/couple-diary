import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { todayKST } from "@/lib/time";
import { mergeKinds, promptFor, type PartnerNote, type SelfNote } from "@/lib/notes";
import { NoteTabs } from "@/components/note-tabs";
import { Loading } from "@/components/ui";

export default function NotePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { user, me, partner, supabase } = await getPeople();
  const name = displayName(partner);
  const [{ data, error }, settings, self] = await Promise.all([
    supabase
      .from("partner_notes")
      .select("id, kind, label, content, pinned, done_at, created_at, updated_at")
      .eq("author_id", user.id)
      .order("pinned", { ascending: false })
      .order("sort", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("note_settings").select("kinds, updated_at").eq("author_id", user.id).maybeSingle(),
    // 권한(RLS)이 내가 적은 것과 상대가 나에게 알려준 것만 돌려줘요
    supabase
      .from("self_notes")
      .select("id, author_id, title, emoji, color, topic, content, pinned, shared_with, shared_at, seen_at, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);
  const notes = (data ?? []) as PartnerNote[];
  const kinds = mergeKinds(
    settings.data?.kinds,
    notes.map((n) => n.kind),
  );
  const visible = kinds.filter((k) => !k.hidden).map((k) => k.key);

  const selfNotes = (self.data ?? []) as SelfNote[];
  const received = selfNotes.filter((n) => n.author_id !== user.id).sort((a, b) => (b.shared_at ?? "").localeCompare(a.shared_at ?? ""));

  return (
    <NoteTabs
      book={
        error || settings.error
          ? null
          : { notes, kinds, kindsBase: settings.data?.updated_at ?? null, userId: user.id, partnerName: name, prompt: promptFor(todayKST(), name, visible) }
      }
      self={self.error ? null : { mine: selfNotes.filter((n) => n.author_id === user.id).sort((a, b) => Number(b.pinned) - Number(a.pinned)), received }}
      userId={user.id}
      partnerId={partner?.id ?? null}
      partnerName={name}
      myName={me.nickname || "나"}
    />
  );
}
