"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Chip } from "@/components/cycle-log";
import { cx } from "@/components/ui";
import { ALL_FINE, BELLY, BODY, HEART, SLOTS, SYMPTOMS_FIRST, SYMPTOMS_MORE, slotFilled, slotOf, type SharedDay, type Slot, type SlotKey } from "@/lib/body";
import { symptomName } from "@/lib/cycle";

export function Pick({ label, items, value, onPick }: { label: string; items: { emoji: string; label: string }[]; value: number | null; onPick: (v: number | null) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 px-1 text-xs font-semibold text-stone-500">{label}</p>
      <div className={cx("grid gap-1.5", items.length > 3 ? "grid-cols-4" : "grid-cols-3")}>
        {items.map((it, i) => (
          <button
            key={it.label}
            type="button"
            aria-pressed={value === i}
            onClick={() => onPick(value === i ? null : i)}
            className={cx(
              "flex flex-col items-center gap-1 whitespace-nowrap rounded-2xl pb-2 pt-2.5 font-semibold transition active:scale-95",
              items.length > 3 ? "text-[12px] tracking-tight" : "text-[13px]",
              value === i ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-600",
            )}
          >
            <span aria-hidden className="text-[22px] leading-none">
              {it.emoji}
            </span>
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 한 때(아침, 점심, 저녁)의 칸. 누르면 바로 저장하고, 고른 것을 다시 누르면 비워요. */
export function SlotForm({ day, slot, partnerName, onChange }: { day: SharedDay; slot: SlotKey; partnerName: string; onChange: (patch: Partial<Slot>) => void }) {
  const v = slotOf(day, slot);
  const [more, setMore] = useState(false);
  const [asked, setAsked] = useState(false);
  // 바로 앞 때와 비슷하면 한 번에
  const before = SLOTS.slice(0, SLOTS.findIndex((s) => s.key === slot)).findLast((s) => slotFilled(slotOf(day, s.key)));
  const quick = "min-w-0 flex-1 rounded-full bg-stone-100 py-2.5 text-sm font-semibold text-stone-700 transition active:scale-95";
  // 접어 둔 것 중에 고른 것은 늘 보여요
  const shown = [...SYMPTOMS_FIRST, ...SYMPTOMS_MORE.filter((s) => more || v.symptoms.includes(s))];

  // 증상은 힘들다고 눌렀을 때만 펼쳐요. 괜찮은 날에는 세 줄만 보이게.
  const symptoms = asked || (v.body ?? 0) > 0 || v.symptoms.length > 0;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex gap-1.5">
        <button type="button" onClick={() => onChange(ALL_FINE)} className={quick}>
          🌿 다 괜찮아요
        </button>
        {before && (
          <button type="button" onClick={() => onChange(slotOf(day, before.key))} className={quick}>
            {before.label}과 같아요
          </button>
        )}
      </div>
      <Pick label="몸" items={BODY} value={v.body} onPick={(body) => onChange({ body })} />
      <Pick label="밥 먹고 속은" items={BELLY} value={v.belly} onPick={(belly) => onChange({ belly })} />
      <Pick label="심장은" items={HEART} value={v.heart} onPick={(heart) => onChange({ heart })} />
      {!symptoms && (
        <button type="button" onClick={() => setAsked(true)} className="flex items-center gap-1 self-start rounded-full px-1 py-2 text-sm font-semibold text-stone-500">
          다른 증상도 적기 <ChevronDown className="size-4" />
        </button>
      )}
      <div role="group" aria-label="다른 증상" hidden={!symptoms}>
        <p className="mb-1.5 px-1 text-xs font-semibold text-stone-500">다른 증상 (있을 때만, 여러 개 골라도 돼요)</p>
        <div className="flex flex-wrap gap-1.5">
          {shown.map((s) => (
            <Chip key={s} on={v.symptoms.includes(s)} onClick={() => onChange({ symptoms: v.symptoms.includes(s) ? v.symptoms.filter((x) => x !== s) : [...v.symptoms, s] })}>
              {symptomName(s)}
            </Chip>
          ))}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-stone-500">
            {more ? "접기" : "더 보기"} <ChevronDown className={cx("size-4 transition", more && "rotate-180")} />
          </button>
        </div>
      </div>
      {v.body === 2 && (
        <Link href="/mood" className="rounded-2xl bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-700">
          {partnerName}에게 ‘이거 필요해’ 보내기
        </Link>
      )}
    </div>
  );
}
