"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, ExternalLink, MapPin, Trash2 } from "lucide-react";
import { deleteWishes } from "@/app/actions";
import { cx } from "@/components/ui";

export type WishItem = {
  id: string;
  title: string;
  url: string | null;
  urlLabel: string | null;
  memo: string | null;
  done: boolean;
  mine: boolean;
  by: string | null;
  visited: string | null;
};

type Group = { title: string; items: WishItem[]; hideEmpty?: boolean };

/**
 * 위시 목록: 왼쪽 네모로 골라서 한꺼번에 지우고, 칸을 누르면 자세히 보기로 가요.
 * 지우기는 내가 추가한 것만 돼서, 상대가 추가한 것엔 네모가 없어요.
 */
export function WishList({ groups, kind }: { groups: Group[]; kind: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const toggle = (id: string) => {
    setArmed(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const mineIds = groups.flatMap((g) => g.items.filter((w) => w.mine).map((w) => w.id));
  const allOn = mineIds.length > 0 && mineIds.every((id) => selected.has(id));

  const remove = () => {
    if (!armed) return setArmed(true);
    start(async () => {
      try {
        await deleteWishes([...selected]);
        setSelected(new Set());
        setArmed(false);
        setError(null);
      } catch {
        setError("지우지 못했어요. 다시 시도해 주세요.");
      }
    });
  };

  return (
    <>
      {groups.map((g, i) =>
        g.items.length === 0 && g.hideEmpty ? null : (
          <section key={i} className="flex flex-col gap-2.5">
            {g.title && <h2 className="px-1 text-sm font-bold text-stone-500">{g.title}</h2>}
            {g.items.length === 0 && <p className="px-1 text-sm text-stone-400">아직 없어요</p>}
            {g.items.map((w) => {
              const on = selected.has(w.id);
              return (
                <div
                  key={w.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/wish/${w.id}`)}
                  onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && router.push(`/wish/${w.id}`)}
                  className={cx(
                    "flex cursor-pointer items-start gap-3 rounded-[28px] bg-white/90 p-4 shadow-soft ring-1 ring-brand-100/60 backdrop-blur transition active:scale-[0.99]",
                    on && "ring-2 ring-brand-300",
                  )}
                >
                  {w.mine ? (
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
                  ) : (
                    <span className="size-6 shrink-0" aria-hidden />
                  )}
                  <div className={cx("min-w-0 flex-1", w.done && "opacity-60")}
                  >
                    <p className={cx("font-semibold text-stone-800", w.done && "line-through")}>{w.title}</p>
                    {w.memo && <p className="mt-0.5 text-sm text-stone-500">{w.memo}</p>}
                    {w.url && (
                      <a
                        href={w.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-600"
                      >
                        {kind === "place" ? <MapPin className="size-3.5 shrink-0" /> : <ExternalLink className="size-3.5 shrink-0" />}
                        <span className="truncate">{w.urlLabel}</span>
                      </a>
                    )}
                    {(w.by || w.visited) && (
                      <p className="mt-1.5 text-[11px] text-stone-400">{[w.visited, w.by].filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                  <ChevronRight className="mt-0.5 size-5 shrink-0 text-stone-300" aria-hidden />
                </div>
              );
            })}
          </section>
        ),
      )}

      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
          <div className="flex w-full max-w-md items-center gap-2 rounded-full bg-white/95 p-2 shadow-soft ring-1 ring-brand-100 backdrop-blur">
            <button
              type="button"
              onClick={() => {
                setArmed(false);
                setSelected(allOn ? new Set() : new Set(mineIds));
              }}
              className="whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold text-stone-500 active:bg-stone-100"
            >
              {allOn ? "선택 해제" : "모두 선택"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={remove}
              className={cx(
                "ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-bold transition active:scale-[0.97] disabled:opacity-50",
                armed ? "bg-brand-600 text-onbrand" : "bg-brand-500 text-onbrand",
              )}
            >
              <Trash2 className="size-4" />
              {pending ? "지우는 중…" : armed ? `${selected.size}개 정말 삭제?` : `${selected.size}개 삭제`}
            </button>
          </div>
        </div>
      )}
      {error && <p className="px-2 text-sm text-brand-600">{error}</p>}
    </>
  );
}
