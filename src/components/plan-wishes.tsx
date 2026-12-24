"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { NoteSheet } from "@/components/note-sheet";
import { ScrollRow } from "@/components/scroll-row";
import { Button, cx } from "@/components/ui";

export type PickWish = { id: string; kind: "place" | "food"; title: string; url: string | null; area: string | null };

/** 담아 둔 가고 싶은 곳·먹고 싶은 것을 골라 일정에 넣는 창. 고른 순서대로 들어가요. */
export function PlanWishes({ wishes, used, onPick, onClose }: { wishes: PickWish[]; used: Set<string>; onPick: (list: PickWish[]) => void; onClose: () => void }) {
  const [area, setArea] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const areas = [...new Set(wishes.flatMap((w) => w.area ?? []))].sort((a, b) => a.localeCompare(b));
  const toggle = (id: string) => setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  return (
    <NoteSheet title="위시에서 고르기" onClose={onClose} closeOnBackdrop={chosen.length === 0}>
      {areas.length > 0 && (
        <ScrollRow className="shrink-0" rowClassName="flex gap-1.5">
          {[null, ...areas].map((a) => (
            <button
              key={a ?? ""}
              type="button"
              aria-pressed={a === area}
              onClick={() => setArea(a)}
              className={cx("whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold", a === area ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-500")}
            >
              {a ?? "전체"}
            </button>
          ))}
        </ScrollRow>
      )}
      <ul className="min-h-24 divide-y divide-brand-100/60 overflow-y-auto">
        {wishes
          .filter((w) => !area || w.area === area)
          .map((w) => {
            const at = chosen.indexOf(w.id);
            return (
              <li key={w.id}>
                <button type="button" aria-pressed={at >= 0} onClick={() => toggle(w.id)} className="flex w-full items-center gap-3 px-1 py-3 text-left">
                  <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold", at >= 0 ? "bg-brand-500 text-onbrand" : "ring-2 ring-inset ring-brand-200")}>
                    {at >= 0 && (chosen.length > 1 ? at + 1 : <Check className="size-4" strokeWidth={3} />)}
                  </span>
                  <span className="min-w-0 flex-1 break-words text-[15px] font-semibold text-stone-800">
                    {w.kind === "food" ? "🍜" : "📍"} {w.title}
                  </span>
                  {used.has(w.title) && <span className="shrink-0 text-xs text-stone-500">넣었어요</span>}
                </button>
              </li>
            );
          })}
      </ul>
      <div className="flex items-center justify-between gap-2">
        <span className="px-1 text-xs text-stone-500">{chosen.length > 1 && "고른 순서대로 들어가요"}</span>
        <Button size="sm" disabled={chosen.length === 0} onClick={() => onPick(chosen.flatMap((id) => wishes.find((w) => w.id === id) ?? []))}>
          {chosen.length > 0 ? `${chosen.length}곳 넣기` : "넣기"}
        </Button>
      </div>
    </NoteSheet>
  );
}
