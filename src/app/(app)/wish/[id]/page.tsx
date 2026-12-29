import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { formatDayY, todayKST } from "@/lib/time";
import { linkLabel } from "@/lib/link-label";
import { isPrice, wishMeta } from "@/lib/wish";
import { getWishTabs } from "@/lib/wish-tabs";
import { LikeCard, ReserveCard } from "@/components/wish-toggles";
import { deleteWish, toggleWish } from "@/app/actions";
import { VisitForm } from "@/components/visit-form";
import { WishInfo } from "@/components/wish-info";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SafeForm } from "@/components/safe-form";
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
  const [{ data: w }, { data: reservation }, { data: from }, { custom }] = await Promise.all([
    supabase
      .from("wishes")
      .select("id, kind, author_id, title, url, memo, done, visited_on, review, photos, area, liked_at, price, rating, again, trip")
      .eq("id", id)
      .maybeSingle(),
    // 상대의 선물을 내가 몰래 찜했는지 (선물이 아니면 줄이 없어요)
    supabase.from("gift_reservations").select("wish_id").eq("wish_id", id).maybeSingle(),
    // 이 곳에서 시작한 일정들
    supabase.from("plans").select("id, title, start_on").eq("wish_id", id).order("created_at"),
    getWishTabs(),
  ]);
  if (!w) notFound();
  const plans = w.kind === "place" ? from : null;
  const mine = w.author_id === user.id;
  const meta = wishMeta(w.kind, custom);
  const noun = meta?.noun ?? "항목";
  const by = partner ? `${mine ? "내가" : josa(displayName(partner), "이/가")} 추가했어요` : null;

  return (
    <>
      <WishInfo
        id={w.id}
        kind={w.kind}
        label={meta ? `${meta.emoji} ${meta.label}` : ""}
        title={w.title}
        url={w.url}
        urlLabel={w.url ? linkLabel(w.url) : null}
        memo={w.memo}
        by={by}
        area={w.area}
        price={isPrice(w.price) ? w.price : null}
        trip={!!w.trip}
      />

      {meta?.shared && !w.done && (mine ? w.liked_at : partner) && (
        mine ? (
          <Card className="text-sm font-semibold text-brand-600">♥ {josa(displayName(partner), "이/가")} {meta.want} 싶대요</Card>
        ) : (
          <LikeCard
            key={String(!!w.liked_at)}
            id={w.id}
            liked={!!w.liked_at}
            want={meta.want}
            byText={`${josa(displayName(partner), "이/가")} 넣은 ${w.kind === "food" ? "음식" : w.kind === "place" ? "곳" : "것"}이에요`}
          />
        )
      )}

      {plans && (plans.length > 0 || !w.done) && (
        <Card className="flex flex-col gap-2">
          {plans.map((p) => (
            <Link key={p.id} href={`/plan/${p.id}`} className="flex items-center gap-2 rounded-2xl bg-brand-50/70 px-4 py-3 text-sm font-semibold text-stone-700">
              <span className="min-w-0 flex-1 truncate">🗓 {p.title}</span>
              <span className="shrink-0 text-xs text-stone-500">{p.start_on ? formatDayY(p.start_on) : "날짜 미정"}</span>
            </Link>
          ))}
          <Link href={`/plan/new?wish=${w.id}`} className="py-1 text-center text-sm font-semibold text-brand-600">
            + {plans.length > 0 ? "일정 하나 더 짜기" : "여기 가는 일정 짜기"}
          </Link>
        </Card>
      )}

      {w.kind === "gift" && !mine && partner && !w.done && (
        <ReserveCard key={String(!!reservation)} id={w.id} reserved={!!reservation} partnerName={displayName(partner)} />
      )}

      {meta?.shared && (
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
          <SafeForm action={toggleWish} errorText="저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.">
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
          </SafeForm>
        </Card>
      )}

      <SafeForm action={deleteWish} errorText="삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요." className="flex flex-col items-center gap-2">
        <input type="hidden" name="id" value={w.id} />
        <input type="hidden" name="back" value="1" />
        <ConfirmDelete
          label={`이 ${noun} 삭제`}
          title={`${josa(w.title, "을/를")} 삭제할까요?`}
          desc={`${w.done && (w.review || w.photos?.length) ? "남긴 후기와 사진도 함께 지워져요. " : ""}${partner ? "상대의 목록에서도 사라지고 " : ""}되돌릴 수 없어요.`}
        />
      </SafeForm>
    </>
  );
}
