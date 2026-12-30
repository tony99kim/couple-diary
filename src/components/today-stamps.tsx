"use client";

import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import { Check, ChevronRight, Stamp } from "lucide-react";
import { NoteSheet } from "@/components/note-sheet";
import { cx } from "@/components/ui";
import { smoothScroll } from "@/lib/scroll-top";
import { keepStamps } from "@/lib/top-kept";

export type StampKey = "prayer" | "diary" | "mood" | "answer";

/** at: 홈 안에 쓰는 칸이 있으면 그 칸의 id. 없으면 href로 가요. */
const ITEMS: { key: StampKey; emoji: string; label: string; href: string; at?: string }[] = [
  { key: "prayer", emoji: "🙏", label: "기도 한 줄 남기기", href: "/#prayer", at: "prayer" },
  { key: "diary", emoji: "📔", label: "일기 쓰기", href: "/diary/new" },
  { key: "mood", emoji: "🌤️", label: "지금 마음 남기기", href: "/mood" },
  { key: "answer", emoji: "💭", label: "오늘의 질문 답하기", href: "/#question", at: "question" },
];

function Mark({ on, mine, who }: { on: boolean; mine?: boolean; who: string }) {
  return (
    <span className="flex w-12 shrink-0 justify-center">
      <span
        role="img"
        aria-label={`${who} ${on ? "했어요" : "아직이에요"}`}
        className={cx("flex size-8 items-center justify-center rounded-full", on ? "bg-brand-500 text-onbrand" : mine ? "ring-2 ring-inset ring-brand-200" : "bg-stone-100")}
      >
        {on && <Check className="size-4" strokeWidth={3} />}
      </span>
    </span>
  );
}

const round =
  "absolute right-[7.25rem] top-[max(1.5rem,env(safe-area-inset-top))] z-10 flex size-10 items-center justify-center rounded-full shadow-soft ring-1 ring-brand-100 backdrop-blur transition active:scale-[0.95] md:right-32 md:top-10";
const part = "bg-white/80 text-stone-500";
const all = "bg-brand-500 text-onbrand";

/** 찍은 만큼 채워지는 테두리. count가 없으면 globals.css의 .kept-stamps가 지난번 수만큼 채워요. */
function Ring({ count }: { count?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 -rotate-90 text-brand-500">
      {ITEMS.map((it, i) => (
        <circle key={it.key} cx="20" cy="20" r="18.2" fill="none" stroke="currentColor" strokeWidth="3" pathLength={100} strokeDasharray="21 79" strokeDashoffset={-(i * 25 + 2)} opacity={count === undefined ? undefined : i < count ? 1 : 0.35} />
      ))}
    </svg>
  );
}

/** 홈을 불러오는 동안 같은 자리에 보이는 같은 모양 */
export function StampsStill() {
  return (
    <div aria-hidden>
      <span className={cx("kept-stamps", round, part)}>
        <Ring />
        <Stamp className="size-[18px]" strokeWidth={2.2} />
      </span>
      <span className={cx("kept-stamps-full", round.replace(" flex ", " "), all)}>
        <Stamp className="size-5" strokeWidth={2.2} />
      </span>
    </div>
  );
}

/** 오늘의 도장: 홈 오른쪽 위, 챙김 달력과 알림 사이 버튼 (빈자리는 top-actions.tsx가 비워 둬요). 누르면 오늘 할 것이 나와요. */
export function TodayStamps({ mine, partner }: { mine: StampKey[]; partner: { name: string; done: StampKey[] } | null }) {
  const [open, setOpen] = useState(false);
  const total = ITEMS.length;
  const count = mine.length;
  const full = count === total;
  useEffect(() => keepStamps(count), [count]);
  const both = full && (!partner || partner.done.length === total);

  const go = (at?: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!at) return;
    e.preventDefault();
    setOpen(false);
    // 창이 닫혀 뒤 화면이 다시 움직일 수 있게 된 다음에 내려가요
    setTimeout(() => document.getElementById(at)?.scrollIntoView({ behavior: smoothScroll(), block: "start" }), 50);
  };

  return (
    <>
      <button
        type="button"
        aria-label={`오늘의 도장 ${total}개 중 ${count}개`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cx(round, full ? all : part)}
      >
        {!full && <Ring count={count} />}
        <Stamp className={full ? "size-5" : "size-[18px]"} strokeWidth={2.2} />
      </button>
      {open && (
        <NoteSheet title="오늘의 도장" onClose={() => setOpen(false)}>
          <div className="flex items-center px-1 text-xs font-semibold text-stone-500">
            <p className="min-w-0 flex-1 break-keep text-sm text-brand-600">
              {both ? "오늘도 완벽해요 🎉" : full ? "오늘 도장을 다 찍었어요!" : count ? `${count}개 찍었어요. ${total - count}개 남았어요!` : "오늘 첫 도장을 찍어 볼까요?"}
            </p>
            <span className="w-12 shrink-0 text-center">나</span>
            {partner && <span className="w-12 shrink-0 truncate text-center">{partner.name}</span>}
            <span className="w-5 shrink-0" />
          </div>
          <ul className="divide-y divide-brand-100/60">
            {ITEMS.map((it) => {
              const on = mine.includes(it.key);
              return (
                <li key={it.key}>
                  <Link href={on && it.key === "diary" ? "/diary?f=mine" : it.href} onClick={go(it.at)} className="flex items-center rounded-2xl px-1 py-3 active:bg-brand-50/60">
                    <span aria-hidden className="mr-3 text-2xl leading-none">
                      {it.emoji}
                    </span>
                    <span className={cx("min-w-0 flex-1 break-keep text-[15px] font-semibold", on ? "text-stone-400" : "text-stone-800")}>{it.label}</span>
                    <Mark on={on} mine who="나" />
                    {partner && <Mark on={partner.done.includes(it.key)} who={partner.name} />}
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-stone-300" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </NoteSheet>
      )}
    </>
  );
}
