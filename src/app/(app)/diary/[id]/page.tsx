import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Lock, Users } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { formatDate, formatDateY, timeAgo } from "@/lib/time";
import { deleteDiary } from "@/app/actions";
import { CommentForm, MyCommentActions } from "@/components/comment-box";
import { DiaryTurn, type Neighbor } from "@/components/diary-turn";
import { DiaryEditor } from "@/components/diary-editor";
import { PhotoGrid } from "@/components/photo-grid";
import { HeartButton } from "@/components/heart-button";
import { signPhotos } from "@/lib/photos";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SafeForm } from "@/components/safe-form";
import { Badge, Card, Loading, cx } from "@/components/ui";

export default function DiaryPage(props: PageProps<"/diary/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Diary {...props} />
      </Suspense>
    </>
  );
}

async function Diary({ params, searchParams }: PageProps<"/diary/[id]">) {
  const { id } = await params;
  const { edit, f } = await searchParams;
  const { user, me, partner, supabase } = await getPeople();

  const [{ data: diary }, { data: comments }, { data: reactions }] = await Promise.all([
    supabase.from("diaries").select("id, title, content, author_id, is_private, is_draft, created_at, updated_at, photos").eq("id", id).maybeSingle(),
    supabase.from("comments").select("id, content, author_id, created_at, edited_at").eq("diary_id", id).order("created_at"),
    supabase.from("reactions").select("user_id").eq("target_type", "diary").eq("target_id", id),
  ]);
  if (!diary) notFound();
  if (diary.is_draft) redirect(`/diary/new?draft=${id}`);

  const mine = diary.author_id === user.id;
  const partnerName = displayName(partner);
  const nameOf = (authorId: string) => (authorId === user.id ? displayName(me) : partnerName);

  if (mine && edit === "1") {
    return <DiaryEditor partnerName={partnerName} initial={diary} />;
  }

  // 앞뒤로 쓴 일기 (볼 수 있는 것만 와요). 목록에서 "나"처럼 골라 보다 왔으면 그 안에서만 넘어가요.
  const filter = f === "mine" || f === "partner" || f === "private" ? f : null;
  const around = () => {
    let q = supabase.from("diaries").select("id, created_at").eq("is_draft", false).limit(1);
    if (filter === "partner") q = q.neq("author_id", user.id);
    else if (filter) q = q.eq("author_id", user.id);
    if (filter === "private") q = q.eq("is_private", true);
    return q;
  };
  const [photoUrls, { data: older }, { data: newer }] = await Promise.all([
    signPhotos(supabase, diary.photos ?? []),
    around().lt("created_at", diary.created_at).order("created_at", { ascending: false }),
    around().gt("created_at", diary.created_at).order("created_at"),
  ]);
  const neighbor = (rows: { id: string; created_at: string }[] | null): Neighbor => (rows?.[0] ? { id: rows[0].id, date: formatDate(rows[0].created_at) } : null);
  const iLiked = !!reactions?.some((r) => r.user_id === user.id);
  const theyLiked = !!reactions?.some((r) => r.user_id !== user.id);

  return (
    <DiaryTurn id={id} query={filter ? `?f=${filter}` : ""} prev={neighbor(older)} next={neighbor(newer)}>
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className={cx("flex size-9 items-center justify-center rounded-full text-sm font-bold", mine ? "bg-stone-100 text-stone-500" : "bg-brand-100 text-brand-600")}>
            {nameOf(diary.author_id).slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-stone-700">{nameOf(diary.author_id)}</p>
            <p className="text-xs text-stone-400">{formatDateY(diary.created_at)}</p>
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
            <SafeForm action={deleteDiary} errorText="삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요.">
              <input type="hidden" name="id" value={id} />
              <ConfirmDelete title="이 일기를 삭제할까요?" desc={`${diary.is_private ? "사진도" : "사진과 댓글도"} 함께 지워지고 되돌릴 수 없어요.`} />
            </SafeForm>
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
                    {c.edited_at && " · 수정됨"}
                  </span>
                  <div
                    className={cx(
                      "max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-2.5 text-[15px] leading-6",
                      cm ? "rounded-br-md bg-brand-500 text-onbrand" : "rounded-bl-md bg-brand-50 text-stone-800",
                    )}
                  >
                    {c.content}
                  </div>
                  {cm && <MyCommentActions id={c.id} diaryId={id} content={c.content} />}
                </li>
              );
            })}
          </ul>
          <CommentForm diaryId={id} />
        </Card>
      )}
    </DiaryTurn>
  );
}
