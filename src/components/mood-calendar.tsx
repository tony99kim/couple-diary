"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { parseNeeds, weatherOf } from "@/lib/mood";
import { cx } from "@/components/ui";

export type MoodLog = { time: string; emoji: string | null; text: string | null; need: string | null; energy: number | null; love: number | null };
export type DayLogs = { mine: MoodLog[]; theirs: MoodLog[] };

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** 마음 날씨 달력: 날짜를 누르면 그날 남긴 마음이 아래에서 올라와요 */
export function MoodCalendarGrid({
  cells,
  byDay,
  today,
  partnerName,
  hasPartner,
}: {
  cells: (string | null)[];
  byDay: Record<string, DayLogs>;
  today: string;
  partnerName: string;
  hasPartner: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const last = (l?: MoodLog[]) => [...(l ?? [])].reverse().find((x) => x.emoji)?.emoji ?? null;
  const day = open ? byDay[open] : undefined;

  return (
    <>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK.map((w, i) => (
          <span key={w} className={cx("pb-1 text-[11px] font-semibold", i === 0 ? "text-brand-500" : "text-stone-400")}>
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const logs = byDay[d];
          const mine = last(logs?.mine);
          const theirs = last(logs?.theirs);
          const has = !!(logs?.mine.length || logs?.theirs.length);
          return (
            <button
              key={d}
              type="button"
              disabled={!has}
              onClick={() => setOpen(d)}
              aria-label={`${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 마음 보기`}
              className={cx(
                "flex aspect-[4/5] flex-col items-center justify-center gap-0.5 rounded-xl transition",
                d === today ? "bg-brand-50 ring-1 ring-brand-200" : has ? "bg-stone-50" : "",
                has && "active:scale-95",
                d > today && "opacity-40",
              )}
            >
              <span className={cx("text-[10px] font-semibold", d === today ? "text-brand-600" : "text-stone-400")}>{Number(d.slice(8))}</span>
              <span className="flex h-4 items-center gap-px text-[13px] leading-none">
                <span>{weatherOf(mine)}</span>
                {hasPartner && <span>{weatherOf(theirs)}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {open && day && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] md:items-center"
          onClick={() => setOpen(null)}
        >
          <div
            role="dialog"
            aria-label="그날의 마음"
            className="max-h-[75vh] w-full max-w-sm overflow-y-auto rounded-[28px] bg-white p-5 shadow-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900">
                {Number(open.slice(5, 7))}월 {Number(open.slice(8))}일의 마음
              </h2>
              <button type="button" onClick={() => setOpen(null)} aria-label="닫기" className="flex size-9 items-center justify-center rounded-full text-stone-400 active:bg-stone-100">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex flex-col gap-4">
              <Person name="나" logs={day.mine} />
              {hasPartner && <Person name={partnerName} logs={day.theirs} />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Person({ name, logs }: { name: string; logs: MoodLog[] }) {
  return (
    <section>
      <p className="mb-2 px-1 text-xs font-bold text-stone-500">{name}</p>
      {logs.length === 0 ? (
        <p className="rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-400">이날은 남긴 마음이 없어요</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {logs.map((l, i) => {
            const needs = parseNeeds(l.need);
            return (
              <li key={i} className="flex gap-3 rounded-2xl bg-brand-50/60 px-4 py-3">
                <span className="text-2xl leading-none">{l.emoji ?? "🙂"}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] text-stone-800">{l.text ?? <span className="text-stone-400">한마디 없음</span>}</p>
                  {needs.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {needs.map((n) => (
                        <span key={n.key} className="whitespace-nowrap rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
                          {n.emoji} {n.badge}
                        </span>
                      ))}
                    </div>
                  )}
                  {(l.energy || l.love) && (
                    <p className="mt-1 text-[11px] font-semibold text-stone-500">
                      {l.energy ? `🔋 ${l.energy}/5` : ""}
                      {l.energy && l.love ? " · " : ""}
                      {l.love ? `💗 ${l.love}/5` : ""}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-[11px] text-stone-400">{l.time}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
