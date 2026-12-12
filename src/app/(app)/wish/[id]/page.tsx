import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { todayKST } from "@/lib/time";
import { linkLabel } from "@/lib/link-label";
import { deleteWish, toggleWish } from "@/app/actions";
import { VisitForm } from "@/components/visit-form";
import { WishInfo } from "@/components/wish-info";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Card, Loading, cx } from "@/components/ui";

const LABELS: Record<string, string> = {
  place: "📍 가고 싶은 곳",
  food: "🍜 먹고 싶은 것",
  gift: "🎁 받고 싶은 선물",
  like: "💗 좋아하는 것",
};

export default function WishDetail(props: PageProps<"/wish/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Detail {...props} />
      </Suspense>
    </>
  );
}

async function Detail({ params }: PageProps<"/wish/[id]">) {
  const { id } = await params;
  const { user, partner, supabase } = await getPeople();
  const { data: w } = await supabase
    .from("wishes")
    .select("id, kind, author_id, title, url, memo, done, visited_on, review, photos")
    .eq("id", id)
    .maybeSingle();
  if (!w) notFound();
  const mine = w.author_id === user.id;
  const by = partner ? `${mine ? "내가" : josa(displayName(partner), "이/가")} 추가했어요` : null;

  return (
    <>
      <WishInfo
        id={w.id}
        kind={w.kind}
        label={LABELS[w.kind] ?? ""}
        title={w.title}
        url={w.url}
        urlLabel={w.url ? linkLabel(w.url) : null}
        memo={w.memo}
        by={by}
      />

      {(w.kind === "place" || w.kind === "food") && (
        <VisitForm
          key={`${w.done}-${w.visited_on}`}
          id={w.id}
          kind={w.kind}
          today={todayKST()}
          initial={{ done: w.done, visited_on: w.visited_on, review: w.review, photos: w.photos ?? [] }}
        />
      )}

      {w.kind === "gift" && (
        <Card className="flex items-center gap-3">
          <p className="flex-1 text-sm font-semibold text-stone-600">{w.done ? "🎁 받았어요" : "아직 못 받았어요"}</p>
          <form action={toggleWish}>
            <input type="hidden" name="id" value={w.id} />
            <input type="hidden" name="done" value={String(w.done)} />
            <button
              className={cx(
                "whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition active:scale-[0.97]",
                w.done ? "bg-stone-100 text-stone-500" : "bg-brand-500 text-onbrand",
              )}
            >
              {w.done ? "아직으로 바꾸기" : "받았어요"}
            </button>
          </form>
        </Card>
      )}

      {mine && (
        <form action={deleteWish} className="flex justify-center">
          <input type="hidden" name="id" value={w.id} />
          <input type="hidden" name="back" value="1" />
          <ConfirmDelete label="이 항목 삭제" confirmLabel="정말 삭제할까요?" className="px-4 py-2 text-sm text-stone-400" />
        </form>
      )}
    </>
  );
}
