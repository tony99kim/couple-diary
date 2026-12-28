import { Suspense } from "react";
import { askedToday } from "@/lib/note-ask";
import { displayName, getPeople } from "@/lib/data";
import { josa } from "@/lib/josa";
import type { ReceivedNote } from "@/lib/notes";
import { NoteAsk } from "@/components/note-ask";
import { NoteReply } from "@/components/note-reply";
import { NoteSides } from "@/components/note-sides";
import { Empty, Loading, PageHeader } from "@/components/ui";

export default function NoteMePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

/** 상대가 나에 대해 적은 노트 가운데 나에게 보여준 것. 맞는지 답해요. */
async function Content() {
  const { user, partner, supabase } = await getPeople();
  const { data, error } = await supabase.rpc("received_notes");
  const notes = (data ?? []) as ReceivedNote[];
  const name = displayName(partner);
  return (
    <>
      <PageHeader title="노트" />
      {partner && <NoteSides side="me" partnerName={name} waiting={notes.filter((n) => !n.answer).length} />}
      {error ? (
        <Empty emoji="🌙" title="노트를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      ) : notes.length === 0 ? (
        <Empty
          emoji="💌"
          title="아직 보여준 노트가 없어요"
          desc={`${josa(name, "이/가")} 나에 대해 적고 보여주면 여기에 나와요.`}
          action={partner && <NoteAsk asked={(await askedToday(user.id, partner.id)) === true} />}
        />
      ) : (
        notes.map((n) => <NoteReply key={n.id} note={n} />)
      )}
    </>
  );
}
