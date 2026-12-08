import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, Lock, Send, Users } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { formatDate, timeAgo } from "@/lib/time";
import { addComment, deleteComment, deleteDiary } from "@/app/actions";
import { DiaryEditor } from "@/components/diary-editor";
import { PhotoGrid } from "@/components/photo-grid";
import { HeartButton } from "@/components/heart-button";
import { signPhotos } from "@/lib/photos";
import { Badge, Button, Card, Loading, cx, inputClass } from "@/components/ui";

export default function DiaryPage(props: PageProps<"/diary/[id]">) {
  return (
    <>
      <Link href="/diary" className="flex w-fit items-center gap-1 text-sm text-stone-400">
        <ChevronLeft className="size-4" /> 일기 목록
      </Link>
      <Suspense fallback={<Loading />}>
        <Diary {...props} />
      </Suspense>
    </>
  );
}

async function Diary({ params, searchParams }: PageProps<"/diary/[id]">) {
  const { id } = await params;
  const { edit } = await searchParams;
  const { user, me, partner, supabase } = await getPeople();

  const { data: diary } = await supabase
    .from("diaries")
    .select("id, title, content, author_id, is_private, is_draft, created_at, updated_at, photos")
    .eq("id", id)
    .maybeSingle();
  if (!diary) notFound();
  if (diary.is_draft) redirect(`/diary/new?draft=${id}`);

  const mine = diary.author_id === user.id;
  const partnerName = displayName(partner);
  const nameOf = (authorId: string) => (authorId === user.id ? displayName(me) : partnerName);

  if (mine && edit === "1") {
    return <DiaryEditor partnerName={partnerName} initial={diary} />;
  }

  const [{ data: comments }, { data: reactions }, photoUrls] = await Promise.all([
    supabase.from("comments").select("id, content, author_id, created_at").eq("diary_id", id).order("created_at"),
    supabase.from("reactions").select("user_id").eq("target_type", "diary").eq("target_id", id),
    signPhotos(supabase, diary.photos ?? []),
  ]);
  const iLiked = !!reactions?.some((r) => r.user_id === user.id);
  const theyLiked = !!reactions?.some((r) => r.user_id !== user.id);

  return (
    <>
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className={cx("flex size-9 items-center justify-center rounded-full text-sm font-bold", mine ? "bg-stone-100 text-stone-500" : "bg-brand-100 text-brand-600")}>
            {nameOf(diary.author_id).slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-stone-700">{nameOf(diary.author_id)}</p>
            <p className="text-xs text-stone-400">{formatDate(diary.created_at)}</p>
          </div>
          {diary.is_private ? (
            <Badge tone="stone">
              <Lock className="size-3" /> 나만 보기
            </Badge>
          ) : (
            <Badge>
              <Users className="size-3" /> 함께 보기
            </Badge>
          )}
        </div>
        {diary.title && <h1 className="mb-2 text-xl font-extrabold text-stone-900">{diary.title}</h1>}
        <p className="whitespace-pre-wrap text-[16px] leading-7 text-stone-700">{diary.content}</p>
        <PhotoGrid urls={(diary.photos ?? []).map((p: string) => photoUrls[p]).filter(Boolean)} className="mt-4" />
        <div className="mt-6 flex items-center justify-end gap-2">
          {!diary.is_private && (
            <span className="mr-auto">
              <HeartButton type="diary" id={id} mine={iLiked} theirs={theyLiked} partnerName={partnerName} />
            </span>
          )}
          {mine && (
            <>
            <Link href={`/diary/${id}?edit=1`} className="rounded-full bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-600">
              수정
            </Link>
            <form action={deleteDiary}>
              <input type="hidden" name="id" value={id} />
              <button className="rounded-full px-4 py-2 text-sm font-semibold text-stone-400">삭제</button>
            </form>
            </>
          )}
        </div>
      </Card>

      {diary.is_private ? (
        <p className="px-2 text-center text-xs text-stone-400">나만 보는 일기라 댓글이 없어요.</p>
      ) : (
        <Card>
          <p className="mb-3 text-sm font-bold text-stone-700">댓글 {comments?.length ? comments.length : ""}</p>
          <ul className="mb-4 flex flex-col gap-3">
            {comments?.length === 0 && <li className="py-2 text-center text-sm text-stone-400">첫 댓글을 남겨 주세요 💬</li>}
            {comments?.map((c) => {
              const cm = c.author_id === user.id;
              return (
                <li key={c.id} className={cx("flex flex-col", cm ? "items-end" : "items-start")}>
                  <span className="mb-1 px-2 text-[11px] text-stone-400">
                    {nameOf(c.author_id)} · {timeAgo(c.created_at)}
                  </span>
                  <div
                    className={cx(
                      "max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-2.5 text-[15px] leading-6",
                      cm ? "rounded-br-md bg-brand-500 text-onbrand" : "rounded-bl-md bg-brand-50 text-stone-800",
                    )}
                  >
                    {c.content}
                  </div>
                  {cm && (
                    <form action={deleteComment}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="diary_id" value={id} />
                      <button className="px-2 pt-1 text-[11px] text-stone-300">삭제</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
          <form action={addComment} className="flex items-center gap-2">
            <input type="hidden" name="diary_id" value={id} />
            <input name="content" required placeholder="따뜻한 한마디" className={inputClass} />
            <Button aria-label="댓글 등록" className="size-12 px-0">
              <Send className="size-5" />
            </Button>
          </form>
        </Card>
      )}
    </>
  );
}
