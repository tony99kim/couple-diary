"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Check, ChevronRight, ExternalLink } from "lucide-react";
import { deleteWishes, toggleWish } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Card, cx } from "@/components/ui";

type Item = {
  id: string;
  title: string;
  memo: string | null;
  url: string | null;
  done: boolean;
  /** 다른 형식일 때 남긴 사진이나 후기가 있어요 (지울 때 알려 줘요) */
  kept: boolean;
};

/** "체크 목록" 형식의 위시: 동그라미를 누르면 바로 체크되고, 글을 누르면 자세히 보기로 가요. */
export function WishChecks({ items, partner }: { items: Item[]; partner: boolean }) {
  // 누르자마자 바뀌고, 저장에 실패하면 저절로 돌아와요
  const [shown, mark] = useOptimistic(items, (list, { id, done }: { id: string; done: boolean }) => list.map((w) => (w.id === id ? { ...w, done } : w)));
  const [, startCheck] = useTransition();
  const [removing, startRemove] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const todo = shown.filter((w) => !w.done);
  const done = shown.filter((w) => w.done);

  const check = (w: Item) =>
    startCheck(async () => {
      setError(null);
      mark({ id: w.id, done: !w.done });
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

  const list = (rows: Item[]) => (
    <Card className="!px-3 !py-1">
      <ul className="divide-y divide-brand-100/60">
        {rows.map((w) => (
          <li key={w.id} className="flex items-center">
            <button type="button" role="checkbox" aria-checked={w.done} aria-label={`${w.title} 체크`} onClick={() => check(w)} className="flex size-12 shrink-0 items-center justify-center active:scale-90">
              <span className={cx("flex size-6 items-center justify-center rounded-full ring-2 transition", w.done ? "bg-brand-500 text-onbrand ring-brand-500" : "text-transparent ring-brand-200")}>
                <Check className="size-4" strokeWidth={3} />
              </span>
            </button>
            <Link href={`/wish/${w.id}`} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 py-2.5">
              <span className="min-w-0 flex-1">
                <span className={cx("block break-words text-[15px] font-semibold", w.done ? "text-stone-400 line-through" : "text-stone-800")}>{w.title}</span>
                {w.memo && <span className="block truncate text-xs leading-5 text-stone-500">{w.memo}</span>}
              </span>
              {!w.url && <ChevronRight className="mx-2 size-4 shrink-0 text-stone-300" aria-hidden />}
            </Link>
            {w.url && (
              <a href={w.url} target="_blank" rel="noreferrer" aria-label={`${w.title} 링크 열기`} className="flex size-11 shrink-0 items-center justify-center text-brand-500">
                <ExternalLink className="size-4" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );

  return (
    <>
      {error && (
        <p role="alert" className="rounded-2xl bg-danger-50 px-4 py-3 text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}
      {todo.length > 0 ? list(todo) : <p className="px-1 text-center text-sm font-semibold text-stone-500">🎉 다 했어요</p>}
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
          {list(done)}
        </section>
      )}
    </>
  );
}
