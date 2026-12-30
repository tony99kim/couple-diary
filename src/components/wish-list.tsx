"use client";

import { useEffect, useMemo, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ChevronRight, ExternalLink, Heart, MapPin, Search, Undo2, X } from "lucide-react";
import { deleteWishes, likeWish, likeWishes, markWishesDone, reorderWishes, unmarkWishesDone } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { HoldSort } from "@/components/hold-sort";
import { Stars } from "@/components/stars";
import { josa } from "@/lib/josa";
import { useBottomBar, usePickingFlag } from "@/lib/bottom-bar";
import { useBackClose } from "@/lib/use-back-close";
import { sortByIds } from "@/lib/sort-ids";
import { holdClass, useLongPress } from "@/lib/use-long-press";
import type { WishKindMeta } from "@/lib/wish";
import { ScrollRow } from "@/components/scroll-row";
import { cx, inputClass } from "@/components/ui";

export type WishItem = {
  id: string;
  title: string;
  url: string | null;
  urlLabel: string | null;
  memo: string | null;
  done: boolean;
  by: string | null;
  visited: string | null;
  mine: boolean;
  area: string | null;
  /** 둘 다 원해요 (추가 안 한 사람이 ♥를 눌렀어요) */
  liked: boolean;
  price: string | null;
  rating: number | null;
  /** 내가 몰래 찜한 선물 (나에게만 보여요) */
  reserved: boolean;
  /** 가고 싶은 곳: 여행이면 true, 데이트면 false */
  trip: boolean;
};

type Group = { title: string; items: WishItem[]; hideEmpty?: boolean };

/**
 * 위시 목록: 칸을 누르면 자세히 보기로 가요. 꾹 눌러 끌면 순서가 바뀌고, 끌지 않고 떼면 여러 개 고르기가 켜져요.
 * 고르는 동안에는 칸을 누르면 골라지고, 한꺼번에 ♥를 누르거나 다녀왔어요로 바꾸거나 지울 수 있어요.
 */
export function WishList({ groups: saved, meta, partnerName }: { groups: Group[]; meta: WishKindMeta; partnerName: string | null }) {
  const router = useRouter();
  // 옮기자마자 보이고, 저장에 실패하면 저절로 돌아와요
  const [groups, setOrder] = useOptimistic(saved, (gs, ids: string[]) => gs.map((g) => ({ ...g, items: sortByIds(g.items, ids) })));
  const [, startMove] = useTransition();
  // null이면 찾기 칸을 닫아 둔 거예요
  const [query, setQuery] = useState<string | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [scope, setScope] = useState<"all" | "date" | "trip">("all");
  // ♥를 누르자마자 보이게 (서버 값이 오면 그걸로 바뀌어요)
  const [likeOverride, setLikeOverride] = useState<Record<string, boolean>>({});
  const [, startLike] = useTransition();

  const all = groups.flatMap((g) => g.items);
  const areas = useMemo(() => {
    const seen = new Map<string, number>();
    for (const g of groups) for (const w of g.items) if (w.area) seen.set(w.area, (seen.get(w.area) ?? 0) + 1);
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  }, [groups]);
  const activeArea = area && areas.includes(area) ? area : null;
  const q = (query ?? "").trim().toLowerCase();
  const shown = (w: WishItem) =>
    (!meta.trip || scope === "all" || (scope === "trip") === w.trip) &&
    (!activeArea || w.area === activeArea) &&
    (!q || [w.title, w.memo, w.area].some((t) => t?.toLowerCase().includes(q)));
  const visibleGroups = groups.map((g) => ({ ...g, items: g.items.filter(shown) }));
  const filtering = !!q || !!activeArea || (meta.trip && scope !== "all");

  const isLiked = (w: WishItem) => likeOverride[w.id] ?? w.liked;
  const [error, setError] = useState<string | null>(null);
  const toggleLike = (w: WishItem) => {
    const want = !isLiked(w);
    setError(null);
    setLikeOverride((o) => ({ ...o, [w.id]: want }));
    startLike(async () => {
      try {
        await likeWish(w.id, want);
      } catch {
        setLikeOverride((o) => ({ ...o, [w.id]: !want }));
        setError("저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  };

  const [picking, setPicking] = useState(false);
  const [picked, setSelected] = useState<Set<string>>(new Set());
  // 고른 사이 상대가 지운 것은 빼요
  const selected = new Set(all.filter((w) => picked.has(w.id)).map((w) => w.id));
  const stop = () => {
    setPicking(false);
    setSelected(new Set());
    setError(null);
  };
  useBackClose(picking, stop);
  usePickingFlag(picking);
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  // 아래 막대 위에 잠깐 뜨는 안내 (♥를 한꺼번에 누른 결과, 누를 수 없는 까닭)
  const [tip, setTip] = useState<string | null>(null);

  useBottomBar(selected.size > 0 || !!error || !!tip);
  useEffect(() => {
    if (!tip) return;
    const t = setTimeout(() => setTip(null), 5000);
    return () => clearTimeout(t);
  }, [tip]);
  // 고른 게 없을 때의 안내(♥ 실패)는 화면을 가리지 않게 잠시 뒤 사라져요
  useEffect(() => {
    if (!error || selected.size > 0) return;
    const t = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(t);
  }, [error, selected.size]);

  const toggle = (id: string) => {
    setError(null);
    setNotice(null);
    setTip(null);
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
    // 마지막 하나까지 풀면 고르기도 끝나요
    setPicking(next.size > 0);
  };

  // 찾거나 거르는 중에는 일부만 보여서, 고르는 중에는 헷갈려서 순서를 못 바꿔요
  const sortable = !filtering && !picking;
  const move = (ids: string[]) => {
    setError(null);
    startMove(async () => {
      setOrder(ids);
      const res = await reorderWishes(ids).catch(() => ({ ok: false }));
      if (!res.ok) setError("순서를 저장하지 못했어요. 다시 옮겨 주세요.");
    });
  };

  const allIds = visibleGroups.flatMap((g) => g.items.map((w) => w.id));
  const allOn = allIds.length > 0 && allIds.every((id) => selected.has(id));

  const remove = () => {
    start(async () => {
      try {
        await deleteWishes([...selected]);
        stop();
      } catch {
        setError("삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
      }
    });
  };

  // 고른 것 중 아직 안 다녀온 것 ("좋아하는 것"에는 이 표시가 없어요)
  const doneWord = meta.done;
  const undone = doneWord ? all.filter((w) => selected.has(w.id) && !w.done).map((w) => w.id) : [];
  const markDone = () =>
    start(async () => {
      try {
        await markWishesDone(undone);
        stop();
        setNotice(meta.shared ? `${undone.length}개를 오늘 ${doneWord}로 표시했어요. 눌러서 날짜와 사진을 남길 수 있어요.` : `${undone.length}개를 ${doneWord}로 표시했어요.`);
      } catch {
        setError("표시하지 못했어요. 다시 시도해 주세요.");
      }
    });

  // 다녀온 것만 골랐을 때는 표시를 취소할 수 있어요 (섞어 골랐을 때는 실수로 풀리지 않게 안 보여요)
  const doneIds = doneWord && undone.length === 0 ? all.filter((w) => selected.has(w.id) && w.done).map((w) => w.id) : [];
  const undoDone = () =>
    start(async () => {
      try {
        await unmarkWishesDone(doneIds);
        stop();
        setNotice(null);
        setTip(`${doneIds.length}개의 ‘${doneWord}’ 표시를 취소했어요.${meta.shared ? " 남긴 사진과 후기는 그대로 있어요." : ""}`);
      } catch {
        setError("취소하지 못했어요. 다시 시도해 주세요.");
      }
    });

  // 고른 것 중 ♥를 누를 수 있는 것: 상대가 담았고, 아직 안 다녀왔고, 아직 안 누른 것
  const canLike = !!meta.want && !!partnerName && undone.length > 0;
  const theirs = all.filter((w) => selected.has(w.id) && !w.mine && !w.done);
  const likeable = theirs.filter((w) => !isLiked(w)).map((w) => w.id);
  const likeAll = () => {
    setError(null);
    if (likeable.length === 0) {
      setTip(theirs.length > 0 ? "고른 것에는 이미 ♥를 눌렀어요." : `내가 담은 것에는 ${josa(partnerName ?? "상대", "이/가")} ♥를 눌러요.`);
      return;
    }
    const mark = (on: boolean) => setLikeOverride((o) => ({ ...o, ...Object.fromEntries(likeable.map((id) => [id, on])) }));
    mark(true);
    start(async () => {
      try {
        const { count } = await likeWishes(likeable);
        stop();
        setTip(count > 0 ? `♥ ${count}개에 ‘나도 ${meta.want} 싶어’를 눌렀어요.` : "그사이 바뀐 위시예요. 목록을 다시 확인해 주세요.");
      } catch {
        mark(false);
        setError("저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  };

  const doneButton = undone.length > 0 && (
    <button
      type="button"
      disabled={pending}
      onClick={markDone}
      className={cx(
        "inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full bg-brand-500 px-3 py-2.5 text-sm font-bold text-onbrand transition active:scale-[0.97] disabled:opacity-50",
        canLike ? "flex-1" : "ml-auto",
      )}
    >
      <Check className="size-4" strokeWidth={3} /> {doneWord}
      {undone.length > 1 && ` ${undone.length}`}
    </button>
  );

  return (
    <>
      {notice && (
        <p role="status" className="rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-600">
          {notice}
        </p>
      )}
      {all.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {meta.trip && (
            <div className="grid grid-cols-3 gap-1 rounded-full bg-brand-50/70 p-1">
              {(
                [
                  ["all", "전체"],
                  ["date", "💕 데이트"],
                  ["trip", "✈️ 여행"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setScope(v)}
                  className={cx(
                    "whitespace-nowrap rounded-full py-2 text-sm font-semibold transition",
                    scope === v ? "bg-white text-brand-600 shadow-soft" : "text-stone-500",
                  )}
                >
                  {label}
                  <span className="ml-1 text-xs font-medium text-stone-400">
                    {v === "all" ? all.length : all.filter((w) => w.trip === (v === "trip")).length}
                  </span>
                </button>
              ))}
            </div>
          )}
          {areas.length > 0 && (
            <ScrollRow className="-mx-5" rowClassName="px-5">
              <div className="flex w-max gap-1.5">
                {[null, ...areas].map((a) => (
                  <button
                    key={a ?? "all"}
                    type="button"
                    onClick={() => setArea(a)}
                    className={cx(
                      "whitespace-nowrap rounded-full px-3.5 py-2.5 text-xs font-semibold transition",
                      activeArea === a ? "bg-brand-500 text-onbrand" : "bg-white/80 text-stone-500 ring-1 ring-brand-100",
                    )}
                  >
                    {a ? `📍 ${a}` : "모든 동네"}
                  </button>
                ))}
              </div>
            </ScrollRow>
          )}
          {query !== null && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={meta.area ? "이름·메모·동네로 찾기" : "이름·메모로 찾기"}
                aria-label="찾을 말"
                className={cx(inputClass, "!rounded-full !bg-white/90 !px-11")}
              />
              <button type="button" aria-label="찾기 닫기" onClick={() => setQuery(null)} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-stone-400">
                <X className="size-4" />
              </button>
            </div>
          )}
          <div data-no-turn={picking || undefined} className="-my-1.5 flex items-center justify-between px-1 text-xs font-semibold">
            <button type="button" onClick={() => (picking ? stop() : setPicking(true))} className="py-2.5 text-brand-600">
              {picking ? `그만 고르기${selected.size > 0 ? ` (${selected.size}개 골랐어요)` : ""}` : "여러 개 고르기"}
            </button>
            {all.length > 5 && query === null && (
              <button type="button" onClick={() => setQuery("")} className="flex items-center gap-1 py-2.5 text-stone-500">
                <Search className="size-4" /> 찾기
              </button>
            )}
          </div>
        </div>
      )}

      {filtering && visibleGroups.every((g) => g.items.length === 0) && (
        <p className="px-1 py-6 text-center text-sm text-stone-400">찾는 항목이 없어요</p>
      )}

      {visibleGroups.map((g, i) =>
        (filtering || g.hideEmpty) && g.items.length === 0 ? null : (
          <section key={i} className="flex flex-col gap-2.5">
            {g.title && <h2 className="px-1 text-sm font-bold text-stone-500">{g.title}</h2>}
            {g.items.length === 0 && <p className="px-1 text-sm text-stone-400">아직 없어요</p>}
            <HoldSort id={`wishes-${i}`} ids={g.items.map((w) => w.id)} what="위시를" onPick={toggle} onMove={move}>
              {g.items.map((w) => {
                const on = selected.has(w.id);
                return (
                  <WishCard
                    key={w.id}
                    id={w.id}
                    on={on}
                    sortable={sortable}
                    onHold={filtering && !picking ? () => toggle(w.id) : undefined}
                    onOpen={() => (picking ? toggle(w.id) : router.push(`/wish/${w.id}`))}
                  >
                    {picking && (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={`${w.title} 선택`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggle(w.id);
                      }}
                      className="-m-2 p-2"
                    >
                      <span
                        className={cx(
                          "flex size-6 items-center justify-center rounded-lg ring-2 transition",
                          on ? "bg-brand-500 text-onbrand ring-brand-500" : "text-transparent ring-brand-200",
                        )}
                      >
                        <Check className="size-4" strokeWidth={3} />
                      </span>
                    </button>
                    )}
                    <div className={cx("min-w-0 flex-1", w.done && "opacity-60")}>
                      <p className={cx("font-semibold text-stone-800", w.done && "line-through")}>{w.title}</p>
                      {w.memo && <p className="mt-0.5 text-sm text-stone-500">{w.memo}</p>}
                    {(w.url || w.area || isLiked(w) || w.price || w.rating || w.reserved || w.by || w.visited) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {w.url && (
                          <a
                            href={w.url}
                            target="_blank"
                            rel="noreferrer"
                            draggable={false}
                            aria-label={`${w.title} ${w.urlLabel}에서 보기`}
                            onClick={(e) => e.stopPropagation()}
                            className="-my-1.5 inline-flex max-w-full items-center py-1.5 text-[11px] font-semibold text-brand-600"
                          >
                            <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5">
                              {meta.trip ? <MapPin className="size-3 shrink-0" /> : <ExternalLink className="size-3 shrink-0" />}
                              <span className="truncate">{w.urlLabel}</span>
                            </span>
                          </a>
                        )}
                        {w.area && <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-500">📍 {w.area}</span>}
                        {isLiked(w) && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-600">♥ 둘 다 {meta.want} 싶어요</span>}
                        {w.price && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600">💸 {w.price}</span>}
                        {w.reserved && <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-onink">🤫 내가 준비 중</span>}
                        {w.rating ? <Stars value={w.rating} className="text-xs" /> : null}
                        {(w.by || w.visited) && <span className="text-[11px] text-stone-400">{[w.visited, w.by].filter(Boolean).join(" · ")}</span>}
                      </div>
                    )}
                    </div>
                    {meta.want && !w.mine && !w.done && partnerName ? (
                      <button
                        type="button"
                        aria-pressed={isLiked(w)}
                        aria-label={isLiked(w) ? `나도 ${meta.want} 싶어 취소` : `나도 ${meta.want} 싶어`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLike(w);
                        }}
                        className="-m-2 flex flex-col items-center gap-0.5 p-2 active:scale-90"
                      >
                        <Heart className={cx("size-6 transition", isLiked(w) ? "fill-brand-500 text-brand-500" : "text-brand-200")} />
                        <span className="whitespace-nowrap text-[10px] font-semibold text-stone-400">나도</span>
                      </button>
                    ) : (
                      <ChevronRight className="mt-0.5 size-5 shrink-0 text-stone-300" aria-hidden />
                    )}
                  </WishCard>
                );
              })}
            </HoldSort>
          </section>
        ),
      )}

      {(selected.size > 0 || error || tip) && (
        <div className="fixed inset-x-0 bottom-24 z-30 flex flex-col items-center gap-2 px-4 pb-[env(safe-area-inset-bottom)]">
          {error && (
            <p role="alert" className="w-full max-w-md rounded-2xl bg-danger-50 px-4 py-3 text-center text-sm font-semibold text-danger-600 shadow-soft ring-1 ring-danger-100">
              {error}
            </p>
          )}
          {tip && !error && (
            <p role="status" className="w-full max-w-md break-keep rounded-2xl bg-white px-4 py-3 text-center text-sm font-semibold text-brand-600 shadow-soft ring-1 ring-brand-100">
              {tip}
            </p>
          )}
          {selected.size > 0 && (
            <div
              data-no-turn
              className={cx(
                "flex w-full max-w-md flex-col gap-2 bg-white/95 p-2 shadow-soft ring-1 ring-brand-100 backdrop-blur",
                canLike ? "rounded-[28px]" : "rounded-full",
              )}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (allOn) stop();
                    else setSelected(new Set(allIds));
                  }}
                  className="whitespace-nowrap rounded-full px-2.5 py-2.5 text-sm font-semibold text-stone-500 active:bg-stone-100"
                >
                  {allOn ? "해제" : "전체"}
                </button>
                {!canLike && doneButton}
                {doneIds.length > 0 && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={undoDone}
                    className="ml-auto inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-50 px-3 py-2.5 text-sm font-bold text-brand-600 transition active:scale-[0.97] disabled:opacity-50"
                  >
                    <Undo2 className="size-4" /> {doneWord} 취소
                    {doneIds.length > 1 && ` ${doneIds.length}`}
                  </button>
                )}
                <ConfirmDelete
                  label={selected.size > 1 ? `삭제 ${selected.size}` : "삭제"}
                  title={`고른 ${selected.size}개를 삭제할까요?`}
                  desc={`${meta.shared ? "남긴 후기와 사진도 함께 지워져요. " : ""}${partnerName ? "상대의 목록에서도 사라지고 " : ""}되돌릴 수 없어요.`}
                  disabled={pending}
                  onConfirm={remove}
                  className={cx((canLike || (undone.length === 0 && doneIds.length === 0)) && "ml-auto", "!py-2.5")}
                />
              </div>
              {canLike && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={likeAll}
                    className={cx(
                      "inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-brand-50 px-3 py-2.5 text-sm font-bold text-brand-600 transition active:scale-[0.97] disabled:opacity-50",
                      likeable.length === 0 && "opacity-50",
                    )}
                  >
                    <Heart className="size-4 fill-current" /> 나도 {meta.want} 싶어
                    {likeable.length > 1 && ` ${likeable.length}`}
                  </button>
                  {doneButton}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

type CardProps = { id: string; on: boolean; sortable: boolean; onOpen: () => void; onHold?: () => void; children: ReactNode };

/** 위시 한 칸. 끌 때 움직이는 바깥과 눌리는 모양이 있는 안쪽을 나눠야 손가락을 바로 따라와요. */
function WishCard({ id, on, sortable, onOpen, onHold, children }: CardProps) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !sortable });
  const hold = useLongPress(onHold);
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} {...listeners} {...hold} className={cx(holdClass, isDragging && "relative z-10")}>
      <div
        ref={setActivatorNodeRef}
        role="link"
        tabIndex={0}
        aria-describedby={attributes["aria-describedby"]}
        onClick={onOpen}
        onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && !isDragging && onOpen()}
        className={cx(
          "flex cursor-pointer items-start gap-3 rounded-[28px] bg-white/90 p-4 shadow-soft ring-1 ring-brand-100/60 backdrop-blur transition active:scale-[0.99]",
          (on || isDragging) && "!ring-2 !ring-brand-300",
          isDragging && "!bg-white",
        )}
      >
        {children}
      </div>
    </div>
  );
}
