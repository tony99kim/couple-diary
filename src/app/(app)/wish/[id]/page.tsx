import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { formatDay, todayKST } from "@/lib/time";
import { linkLabel } from "@/lib/link-label";
import { isPrice, isWishKind, WISH_KINDS } from "@/lib/wish";
import { LikeCard, ReserveCard } from "@/components/wish-toggles";
import { deleteWish, toggleWish } from "@/app/actions";
import { VisitForm } from "@/components/visit-form";
import { WishInfo } from "@/components/wish-info";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Card, Loading, cx } from "@/components/ui";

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
    .select("id, kind, author_id, title, url, memo, done, visited_on, review, photos, area, liked_at, price, rating, again, trip")
    .eq("id", id)
    .maybeSingle();
  if (!w) notFound();
  const { data: reservation } =
    w.kind === "gift" && w.author_id !== user.id
      ? await supabase.from("gift_reservations").select("wish_id").eq("wish_id", w.id).maybeSingle()
      : { data: null };
  // 이 곳에서 시작한 일정들
  const { data: plans } = w.kind === "place" ? await supabase.from("plans").select("id, title, start_on").eq("wish_id", w.id).order("created_at") : { data: null };
  const mine = w.author_id === user.id;
  const noun = isWishKind(w.kind) ? WISH_KINDS[w.kind].noun : "항목";
  const by = partner ? `${mine ? "내가" : josa(displayName(partner), "이/가")} 추가했어요` : null;

  return (
    <>
      <WishInfo
        id={w.id}
        kind={w.kind}
        label={isWishKind(w.kind) ? `${WISH_KINDS[w.kind].emoji} ${WISH_KINDS[w.kind].label}` : ""}
        title={w.title}
        url={w.url}
        urlLabel={w.url ? linkLabel(w.url) : null}
        memo={w.memo}
        by={by}
        area={w.area}
        price={isPrice(w.price) ? w.price : null}
        trip={!!w.trip}
      />

      {(w.kind === "place" || w.kind === "food") && !w.done && (mine ? w.liked_at : partner) && (
        mine ? (
          <Card className="text-sm font-semibold text-brand-600">♥ {josa(displayName(partner), "이/가")} {w.kind === "food" ? "먹고" : "가고"} 싶대요</Card>
        ) : (
          <LikeCard
            key={String(!!w.liked_at)}
            id={w.id}
            liked={!!w.liked_at}
            food={w.kind === "food"}
            byText={`${josa(displayName(partner), "이/가")} 넣은 ${w.kind === "food" ? "음식" : "곳"}이에요`}
          />
        )
      )}

      {plans && (plans.length > 0 || !w.done) && (
        <Card className="flex flex-col gap-2">
          {plans.map((p) => (
            <Link key={p.id} href={`/wish/plan/${p.id}`} className="flex items-center gap-2 rounded-2xl bg-brand-50/70 px-4 py-3 text-sm font-semibold text-stone-700">
              <span className="min-w-0 flex-1 truncate">🗓 {p.title}</span>
              <span className="shrink-0 text-xs text-stone-500">{p.start_on ? formatDay(p.start_on) : "날짜 미정"}</span>
            </Link>
          ))}
          <Link href={`/wish/plan/new?wish=${w.id}`} className="py-1 text-center text-sm font-semibold text-brand-600">
            + {plans.length > 0 ? "일정 하나 더 짜기" : "여기 가는 일정 짜기"}
          </Link>
        </Card>
      )}

      {w.kind === "gift" && !mine && partner && !w.done && (
        <ReserveCard key={String(!!reservation)} id={w.id} reserved={!!reservation} partnerName={displayName(partner)} />
      )}

      {(w.kind === "place" || w.kind === "food") && (
        <VisitForm
          key={w.id}
          id={w.id}
          kind={w.kind}
          today={todayKST()}
          initial={{ done: w.done, visited_on: w.visited_on, review: w.review, photos: w.photos ?? [], rating: w.rating, again: w.again ?? false }}
        />
      )}

      {w.kind === "gift" && (
        <Card className="flex items-center gap-3">
          <p className="flex-1 text-sm font-semibold text-stone-600">{w.done ? "🎁 받았어요" : "아직 못 받았어요"}</p>
          <form action={toggleWish}>
            <input type="hidden" name="id" value={w.id} />
            <input type="hidden" name="to" value={String(!w.done)} />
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

      <form action={deleteWish} className="flex justify-center">
        <input type="hidden" name="id" value={w.id} />
        <input type="hidden" name="back" value="1" />
        <ConfirmDelete
          label={`이 ${noun} 삭제`}
          title={`${josa(w.title, "을/를")} 삭제할까요?`}
          desc={`${w.done && (w.review || w.photos?.length) ? "남긴 후기와 사진도 함께 지워져요. " : ""}${partner ? "상대의 목록에서도 사라지고 " : ""}되돌릴 수 없어요.`}
        />
      </form>
    </>
  );
}
