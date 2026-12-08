import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/time";
import { addComment, deleteComment, deleteDiary, updateDiary } from "@/app/actions";
import { DiaryForm } from "@/components/diary-form";
import { Button, Card, Loading, inputClass } from "@/components/ui";

export default function DiaryPage(props: PageProps<"/diary/[id]">) {
  return (
    <>
      <Link href="/diary" className="text-sm text-stone-400">← 일기 목록</Link>
      <Suspense fallback={<Loading />}>
        <Diary {...props} />
      </Suspense>
    </>
  );
}

async function Diary({ params, searchParams }: PageProps<"/diary/[id]">) {
  const { id } = await params;
  const { edit } = await searchParams;
  const { user, partner, supabase } = await getPeople();

  const { data: diary } = await supabase
    .from("diaries")
    .select("id, title, content, author_id, is_private, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();
  if (!diary) notFound();

  const mine = diary.author_id === user.id;
  const nameOf = (authorId: string) => (authorId === user.id ? "나" : displayName(partner));

  if (mine && edit === "1") {
    return <DiaryForm action={updateDiary} diary={diary} />;
  }

  const { data: comments } = await supabase
    .from("comments")
    .select("id, content, author_id, created_at")
    .eq("diary_id", id)
    .order("created_at");

  return (
    <>
      <Card>
        <p className="text-xs text-stone-400">
          {nameOf(diary.author_id)} · {formatDate(diary.created_at)}
          {diary.is_private && " · 🔒 나만 보기"}
        </p>
        {diary.title && <h1 className="mt-1 text-xl font-bold">{diary.title}</h1>}
        <p className="mt-3 whitespace-pre-wrap leading-relaxed">{diary.content}</p>
        {mine && (
          <div className="mt-4 flex justify-end gap-3 text-sm">
            <Link href={`/diary/${id}?edit=1`} className="text-stone-500">수정</Link>
            <form action={deleteDiary}>
              <input type="hidden" name="id" value={id} />
              <button className="text-stone-400">삭제</button>
            </form>
          </div>
        )}
      </Card>

      {!diary.is_private && (
        <Card>
          <h2 className="mb-3 font-semibold">💬 댓글 {comments?.length ? comments.length : ""}</h2>
          <ul className="mb-3 flex flex-col gap-3">
            {comments?.map((c) => (
              <li key={c.id} className={`rounded-xl p-3 ${c.author_id === user.id ? "bg-stone-50" : "bg-rose-50"}`}>
                <p className="text-xs text-stone-400">{nameOf(c.author_id)} · {formatDateTime(c.created_at)}</p>
                <p className="mt-1 whitespace-pre-wrap">{c.content}</p>
                {c.author_id === user.id && (
                  <form action={deleteComment} className="mt-1 text-right">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="diary_id" value={id} />
                    <button className="text-xs text-stone-400">삭제</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <form action={addComment} className="flex gap-2">
            <input type="hidden" name="diary_id" value={id} />
            <input name="content" required placeholder="댓글 남기기" className={inputClass} />
            <Button>등록</Button>
          </form>
        </Card>
      )}
    </>
  );
}
