import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarPlus, ExternalLink, MapPin } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { formatDayY, todayKST } from "@/lib/time";
import { linkLabel, linkName } from "@/lib/link-label";
import { PRICES, isPrice, wishMeta } from "@/lib/wish";
import { getWishTabs } from "@/lib/wish-tabs";
import { LikeRow, ReserveRow } from "@/components/wish-toggles";
import { deleteWish, toggleWish } from "@/app/actions";
import { VisitForm } from "@/components/visit-form";
import { WishOthers } from "@/components/wish-others";
import { WishFill, WishInfo } from "@/components/wish-info";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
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
  const plans = from;
  const mine = w.author_id === user.id;
  const meta = wishMeta(w.kind, custom);
  const noun = meta?.noun ?? "항목";
  const by = partner ? `${mine ? "내가" : josa(displayName(partner), "이/가")} 추가했어요` : null;

  // 상대가 넣은 것에는 ♥ 줄이 누가 넣었는지도 알려 줘요
  const likeRow = !!meta?.want && !w.done && !mine && !!partner;
  const reserveRow = w.kind === "gift" && !mine && !!partner && !w.done;
  const area = meta?.area ? w.area : null;
  const price = meta?.price && isPrice(w.price) ? w.price : null;
  const canPlan = !!meta?.trip && !w.done;
  const tiles = (w.url ? 1 : 0) + (canPlan ? 1 : 0);
  // 내용이 적으면 화면이 비어 보여서, 빈 칸을 채우는 버튼과 같은 분류의 다른 위시를 보여 줘요. 많으면 그대로 둬요.
  const amount = [w.memo, (w.memo?.length ?? 0) > 100, w.url, area || price, likeRow, reserveRow, canPlan].filter(Boolean).length + (plans?.length ?? 0);
  const recorded = !!meta?.record && w.done;
  // "메모 적기"는 메모가 없으면 늘 보여 줘요. 기록을 남긴 뒤에는 후기 칸이 있고, 상대의 선물에 적으면 상대에게 보여서 빼요.
  const canFill = !recorded && (w.kind !== "gift" || mine);
  const fillMemo = canFill && !w.memo;
  const fillUrl = canFill && !w.done && !w.url && amount <= 1;
  let others = null;
  if (meta && !recorded && amount <= 2) {
    let q = supabase.from("wishes").select("id, title, liked_at").eq("kind", w.kind).eq("done", false).neq("id", w.id);
    if (!meta.shared) q = q.eq("author_id", w.author_id);
    const { data: rows } = await q.order("liked_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(3);
    if (rows?.length)
      others = (
        <WishOthers
          title={`${meta.shared || !partner ? "" : mine ? "나의 " : `${displayName(partner)}의 `}다른 ${meta.label}`}
          listHref={`/wish?kind=${w.kind}`}
          items={rows.map((r) => ({ id: r.id, title: r.title, liked: !!meta.want && !!r.liked_at }))}
        />
      );
  }
  const tile = cx(
    "flex min-w-0 items-center justify-center rounded-2xl bg-brand-50 px-3 text-sm font-semibold text-brand-600 transition active:scale-[0.98] active:bg-brand-100",
    tiles > 1 ? "flex-col gap-1.5 py-4" : "gap-2 py-3.5",
  );

  const body = (area || price || w.memo || likeRow || tiles > 0 || !!plans?.length || reserveRow || fillMemo || fillUrl) && (
    <>
      {(area || price) && (
        <div className="flex flex-wrap gap-1.5">
          {area && <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-500">📍 {area}</span>}
          {price && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-600">💸 {PRICES[price]}</span>}
        </div>
      )}
      {w.memo && <p className="whitespace-pre-wrap break-words px-1 text-[15px] leading-6 text-stone-700">{w.memo}</p>}
      {(fillMemo || fillUrl) && (
        <div className={cx("grid gap-2", fillMemo && fillUrl && "grid-cols-2")}>
          {fillMemo && <WishFill field="memo" />}
          {fillUrl && <WishFill field="url" />}
        </div>
      )}
      {likeRow && (
        <LikeRow
          key={String(!!w.liked_at)}
          id={w.id}
          liked={!!w.liked_at}
          want={meta.want}
          byText={`${josa(displayName(partner), "이/가")} 넣은 ${meta.form === "food" ? "음식" : meta.trip ? "곳" : "것"}이에요`}
        />
      )}
      {tiles > 0 && (
        <div className={cx("grid gap-2", tiles > 1 && "grid-cols-2")}>
          {w.url && (
            <a href={w.url} target="_blank" rel="noreferrer" className={tile}>
              {meta?.trip ? <MapPin className="size-5 shrink-0" /> : <ExternalLink className="size-5 shrink-0" />}
              <span className="max-w-full truncate">{tiles > 1 ? linkName(w.url) : linkLabel(w.url)}</span>
            </a>
          )}
          {canPlan && (
            <Link href={`/plan/new?wish=${w.id}`} className={tile}>
              <CalendarPlus className="size-5 shrink-0" />
              <span>{plans?.length ? "일정 하나 더 짜기" : "일정 짜기"}</span>
            </Link>
          )}
        </div>
      )}
      {plans?.map((p) => (
        <Link key={p.id} href={`/plan/${p.id}`} className="flex items-center gap-2 rounded-2xl bg-stone-100 px-4 py-3 text-sm font-semibold text-stone-700">
          <span className="min-w-0 flex-1 truncate">🗓 {p.title}</span>
          <span className="shrink-0 text-xs text-stone-500">{p.start_on ? formatDayY(p.start_on) : "날짜 미정"}</span>
        </Link>
      ))}
      {reserveRow && <ReserveRow key={String(!!reservation)} id={w.id} reserved={!!reservation} partnerName={displayName(partner)} />}
    </>
  );

  return (
    <WishInfo
      key={w.id}
      id={w.id}
      meta={meta}
      title={w.title}
      url={w.url}
      memo={w.memo}
      by={likeRow ? null : by}
      liked={meta?.want && !w.done && mine && w.liked_at ? `♥ ${josa(displayName(partner), "이/가")} ${meta.want} 싶대요` : null}
      area={area}
      price={price}
      trip={!!w.trip}
      remove={
        <SafeForm action={deleteWish} errorText="삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요." className="flex flex-col items-center gap-2">
          <input type="hidden" name="id" value={w.id} />
          <input type="hidden" name="back" value="1" />
          <ConfirmDelete
            label={`이 ${noun} 삭제`}
            title={`${josa(w.title, "을/를")} 삭제할까요?`}
            desc={`${w.done && (w.review || w.photos?.length) ? "남긴 후기와 사진도 함께 지워져요. " : ""}${partner ? "상대의 목록에서도 사라지고 " : ""}되돌릴 수 없어요.`}
          />
        </SafeForm>
      }
    >
      {meta?.record ? (
        <VisitForm
          key={w.id}
          id={w.id}
          meta={meta}
          today={todayKST()}
          initial={{ done: w.done, visited_on: w.visited_on, review: w.review, photos: w.photos ?? [], rating: w.rating, again: w.again ?? false }}
          below={others}
        >
          {body}
        </VisitForm>
      ) : (
        (body || meta?.done) && (
          <Card className="flex flex-col gap-3">
            {body}
            {meta?.done && (
              <SafeForm action={toggleWish} errorText="저장하지 못했어요. 잠시 뒤 다시 눌러 주세요." className="flex flex-col gap-2">
                <input type="hidden" name="id" value={w.id} />
                <input type="hidden" name="to" value={String(!w.done)} />
                {w.done ? (
                  <div className="flex items-center justify-between gap-3">
                    <p className="px-1 text-[15px] font-bold text-stone-800">{w.kind === "gift" ? "🎁" : "✅"} {meta.done}</p>
                    <SubmitButton size="sm" variant="neutral" pendingText="바꾸는 중…">
                      {meta.done} 취소
                    </SubmitButton>
                  </div>
                ) : (
                  <SubmitButton size="lg" pendingText="저장 중…">
                    {meta.done}
                  </SubmitButton>
                )}
              </SafeForm>
            )}
          </Card>
        )
      )}
      {!meta?.record && others}
    </WishInfo>
  );
}
