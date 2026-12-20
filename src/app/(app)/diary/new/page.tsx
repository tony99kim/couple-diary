import Link from "next/link";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { DiaryEditor } from "@/components/diary-editor";
import { Loading } from "@/components/ui";
import { timeAgo } from "@/lib/time";

export default function NewDiary(props: PageProps<"/diary/new">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Editor {...props} />
      </Suspense>
    </>
  );
}

async function Editor({ searchParams }: PageProps<"/diary/new">) {
  const { draft } = await searchParams;
  const { user, partner, supabase } = await getPeople();
  let initial;
  if (typeof draft === "string") {
    const { data } = await supabase
      .from("diaries")
      .select("id, title, content, is_private, is_draft, photos, updated_at")
      .eq("id", draft)
      .eq("author_id", user.id)
      .maybeSingle();
    if (data) initial = data;
  }
  // 새로 쓰기로 들어왔는데 쓰던 일기가 있으면 이어 쓸 수 있게 알려줘요
  let lastDraft: { id: string; title: string | null; content: string; updated_at: string } | null = null;
  if (!initial) {
    const { data } = await supabase
      .from("diaries")
      .select("id, title, content, updated_at")
      .eq("author_id", user.id)
      .eq("is_draft", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    lastDraft = data;
  }
  return (
    <>
      <h1 className="text-[26px] font-extrabold tracking-tight text-stone-900">{initial ? "이어 쓰기 ✏️" : "오늘의 일기 ✏️"}</h1>
      {lastDraft && (
        <Link
          href={`/diary/new?draft=${lastDraft.id}`}
          className="-mt-2 flex items-center gap-3 rounded-[22px] bg-amber-50 px-4 py-3 ring-1 ring-amber-100 transition active:scale-[0.99]"
        >
          <span className="text-xl">📝</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-amber-600">쓰던 일기가 있어요 · {timeAgo(lastDraft.updated_at)}</span>
            <span className="block truncate text-sm text-stone-600">{lastDraft.title || lastDraft.content.split("\n")[0] || "제목 없음"}</span>
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-xs font-bold text-amber-600 shadow-sm">이어 쓰기</span>
        </Link>
      )}
      <DiaryEditor key={initial?.id ?? "new"} partnerName={displayName(partner)} initial={initial} />
    </>
  );
}
