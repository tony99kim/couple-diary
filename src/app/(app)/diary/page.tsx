import Link from "next/link";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { formatDate } from "@/lib/time";
import { Card, Loading, PageTitle } from "@/components/ui";

export default function DiaryList() {
  return (
    <>
      <PageTitle right={<Link href="/diary/new" className="rounded-xl bg-rose-400 px-3 py-1.5 text-sm font-semibold text-white">+ 일기 쓰기</Link>}>
        📔 교환일기
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  const { user, partner, supabase } = await getPeople();
  const { data: diaries } = await supabase
    .from("diaries")
    .select("id, title, content, author_id, is_private, created_at, comments(count)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (!diaries?.length) {
    return <p className="py-10 text-center text-stone-400">아직 일기가 없어요. 오늘 하루를 적어 볼까요?</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {diaries.map((d) => {
        const mine = d.author_id === user.id;
        const count = (d.comments as unknown as { count: number }[])[0]?.count ?? 0;
        return (
          <li key={d.id}>
            <Link href={`/diary/${d.id}`}>
              <Card className={mine ? "" : "border-l-4 border-rose-300"}>
                <p className="text-xs text-stone-400">
                  {mine ? "나" : displayName(partner)} · {formatDate(d.created_at)}
                  {d.is_private && " · 🔒 나만 보기"}
                </p>
                {d.title && <p className="mt-1 font-semibold">{d.title}</p>}
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-stone-700">{d.content}</p>
                {count > 0 && <p className="mt-2 text-xs text-rose-400">💬 {count}</p>}
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
