import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { DiaryEditor } from "@/components/diary-editor";
import { Loading } from "@/components/ui";

export default function NewDiary(props: PageProps<"/diary/new">) {
  return (
    <>
      <Link href="/diary" className="flex w-fit items-center gap-1 text-sm text-stone-400">
        <ChevronLeft className="size-4" /> 일기 목록
      </Link>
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
      .select("id, title, content, is_private, is_draft, photos")
      .eq("id", draft)
      .eq("author_id", user.id)
      .maybeSingle();
    if (data) initial = data;
  }
  return (
    <>
      <h1 className="text-[26px] font-extrabold tracking-tight text-stone-900">{initial ? "이어 쓰기 ✏️" : "오늘의 일기 ✏️"}</h1>
      <DiaryEditor key={initial?.id ?? "new"} partnerName={displayName(partner)} initial={initial} />
    </>
  );
}
