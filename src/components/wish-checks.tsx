"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ChevronRight, ExternalLink } from "lucide-react";
import { deleteWishes, reorderWishes, toggleWish } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { HoldSort } from "@/components/hold-sort";
import { Card, cx } from "@/components/ui";
import { useBottomBar, usePickingFlag } from "@/lib/bottom-bar";
import { useBackClose } from "@/lib/use-back-close";
import { sortByIds } from "@/lib/sort-ids";
import { holdClass } from "@/lib/use-long-press";

type Item = {
  id: string;
  title: string;
  memo: string | null;
  url: string | null;
  done: boolean;
  /** 다른 형식일 때 남긴 사진이나 후기가 있어요 (지울 때 알려 줘요) */
  kept: boolean;
};

/**
 * "체크 목록" 형식의 위시: 동그라미를 누르면 바로 체크되고, 글을 누르면 자세히 보기로 가요.
 * 꾹 눌러 끌면 순서가 바뀌고, 끌지 않고 떼면 여러 개 고르기가 켜져요.
 */
export function WishChecks({ items, partner }: { items: Item[]; partner: boolean }) {
  // 누르자마자 바뀌고, 저장에 실패하면 저절로 돌아와요
  const [shown, change] = useOptimistic(items, (list, to: { id: string; done: boolean } | { ids: string[] }) =>
    "ids" in to ? sortByIds(list, to.ids) : list.map((w) => (w.id === to.id ? { ...w, done: to.done } : w)),
  );
  const [, startCheck] = useTransition();
  const [removing, startRemove] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setSelected] = useState<Set<string>>(new Set());
  // 고른 사이 상대가 지운 것은 빼요
  const selected = new Set(items.filter((w) => picked.has(w.id)).map((w) => w.id));
  const stop = () => {
    setPicking(false);
    setSelected(new Set());
  };
  useBackClose(picking, stop);
  usePickingFlag(picking);
  const todo = shown.filter((w) => !w.done);
  const done = shown.filter((w) => w.done);

  const check = (w: Item) =>
    startCheck(async () => {
      setError(null);
      change({ id: w.id, done: !w.done });
      const fd = new FormData();
      fd.set("id", w.id);
      fd.set("to", String(!w.done));
      await toggleWish(fd).catch(() => setError("저장하지 못했어요. 다시 눌러 주세요."));
    });
  const removeDone = () =>
    startRemove(async () => {
      setError(null);
      await deleteWishes(done.map((w) => w.id)).catch(() => setError("삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요."));
    });

  useBottomBar(selected.size > 0);
  const pick = (id: string) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
    // 마지막 하나까지 풀면 고르기도 끝나요
    setPicking(next.size > 0);
  };
  const move = (ids: string[]) =>
    startCheck(async () => {
      setError(null);
      change({ ids });
      const res = await reorderWishes(ids).catch(() => ({ ok: false }));
      if (!res.ok) setError("순서를 저장하지 못했어요. 다시 옮겨 주세요.");
    });
  const removePicked = () =>
    startRemove(async () => {
      setError(null);
      try {
        await deleteWishes([...selected]);
        stop();
      } catch {
        setError("삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
      }
    });
  const allOn = shown.every((w) => selected.has(w.id));
  const pickedKept = shown.some((w) => selected.has(w.id) && w.kept);

  const list = (id: string, rows: Item[]) => (
    <Card className="!px-3 !py-1">
      <HoldSort id={id} ids={rows.map((w) => w.id)} what="항목을" onPick={pick} onMove={move}>
        <ul className="divide-y divide-brand-100/60">
          {rows.map((w) => (
            <CheckRow key={w.id} item={w} picking={picking} on={selected.has(w.id)} onPick={() => pick(w.id)} onCheck={() => check(w)} />
          ))}
        </ul>
      </HoldSort>
    </Card>
  );

  return (
    <>
      {error && (
        <p role="alert" className="rounded-2xl bg-danger-50 px-4 py-3 text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}
      <button type="button" data-no-turn={picking || undefined} onClick={() => (picking ? stop() : setPicking(true))} className="-my-2.5 self-start px-1 py-2.5 text-xs font-semibold text-brand-600">
        {picking ? `그만 고르기${selected.size > 0 ? ` (${selected.size}개 골랐어요)` : ""}` : "여러 개 고르기"}
      </button>
      {todo.length > 0 ? list("checks-todo", todo) : <p className="px-1 text-center text-sm font-semibold text-stone-500">🎉 다 했어요</p>}
      {done.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-sm font-bold text-stone-500">✅ 했어요 {done.length}</h2>
            <ConfirmDelete
              label="한 것 모두 삭제"
              title={`체크한 ${done.length}개를 삭제할까요?`}
              desc={`${done.some((w) => w.kept) ? "남긴 후기와 사진도 함께 지워져요. " : ""}${partner ? "상대의 목록에서도 사라지고 " : ""}되돌릴 수 없어요.`}
              disabled={removing}
              onConfirm={removeDone}
            />
          </div>
          {list("checks-done", done)}
        </section>
      )}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
          <div className="flex w-full max-w-md items-center gap-2 rounded-full bg-white/95 p-2 shadow-soft ring-1 ring-brand-100 backdrop-blur">
            <button
              type="button"
              onClick={() => (allOn ? stop() : setSelected(new Set(shown.map((w) => w.id))))}
              className="whitespace-nowrap rounded-full px-2.5 py-2.5 text-sm font-semibold text-stone-500 active:bg-stone-100"
            >
              {allOn ? "해제" : "전체"}
            </button>
            <ConfirmDelete
              label={`삭제 ${selected.size}`}
              title={`고른 ${selected.size}개를 삭제할까요?`}
              desc={`${pickedKept ? "남긴 후기와 사진도 함께 지워져요. " : ""}${partner ? "상대의 목록에서도 사라지고 " : ""}되돌릴 수 없어요.`}
              disabled={removing}
              onConfirm={removePicked}
              className="ml-auto !py-2.5"
            />
          </div>
        </div>
      )}
    </>
  );
}

type RowProps = { item: Item; picking: boolean; on: boolean; onPick: () => void; onCheck: () => void };

function CheckRow({ item: w, picking, on, onPick, onCheck }: RowProps) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: w.id, disabled: picking });
  const words = (
    <span className="min-w-0 flex-1">
      <span className={cx("block break-words text-[15px] font-semibold", w.done ? "text-stone-400 line-through" : "text-stone-800")}>{w.title}</span>
      {w.memo && <span className="block truncate text-xs leading-5 text-stone-500">{w.memo}</span>}
    </span>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...listeners}
      className={cx("flex items-center", holdClass, isDragging && "relative z-10 rounded-2xl bg-white shadow-soft ring-2 ring-brand-300")}
    >
      {picking ? (
        <button type="button" role="checkbox" aria-checked={on} onClick={onPick} className="flex min-h-12 min-w-0 flex-1 items-center py-2.5 text-left">
          {/* 고르는 네모는 체크하는 동그라미와 헷갈리지 않게 모양을 달리해요 */}
          <span className="flex w-12 shrink-0 justify-center">
            <span className={cx("flex size-6 items-center justify-center rounded-lg ring-2 transition", on ? "bg-brand-500 text-onbrand ring-brand-500" : "text-transparent ring-brand-200")}>
              <Check className="size-4" strokeWidth={3} />
            </span>
          </span>
          {words}
        </button>
      ) : (
        <>
          <button type="button" role="checkbox" aria-checked={w.done} aria-label={`${w.title} 체크`} onClick={onCheck} className="flex size-12 shrink-0 items-center justify-center active:scale-90">
            <span className={cx("flex size-6 items-center justify-center rounded-full ring-2 transition", w.done ? "bg-brand-500 text-onbrand ring-brand-500" : "text-transparent ring-brand-200")}>
              <Check className="size-4" strokeWidth={3} />
            </span>
          </button>
          <Link
            ref={setActivatorNodeRef}
            href={`/wish/${w.id}`}
            draggable={false}
            aria-describedby={attributes["aria-describedby"]}
            className="flex min-h-12 min-w-0 flex-1 items-center gap-2 py-2.5"
          >
            {words}
            {!w.url && <ChevronRight className="mx-2 size-4 shrink-0 text-stone-300" aria-hidden />}
          </Link>
          {w.url && (
            <a href={w.url} target="_blank" rel="noreferrer" draggable={false} aria-label={`${w.title} 링크 열기`} className="flex size-11 shrink-0 items-center justify-center text-brand-500">
              <ExternalLink className="size-4" />
            </a>
          )}
        </>
      )}
    </li>
  );
}
