"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { DidForm } from "@/components/body-did";
import { Sleep } from "@/components/body-sleep";
import { SlotForm } from "@/components/body-slot";
import { cx } from "@/components/ui";
import { FACTORS, SLOTS, factorText, factorsFilled, slotFilled, slotOf, slotPatch, slotShort, type BodyDay, type SlotKey } from "@/lib/body";
import { useBodyDay } from "@/lib/use-body-day";

/** 하루의 컨디션: 아침, 점심, 저녁과 하루에 한 번 적는 것. now가 있으면 그때가 아직 비었을 때 펼쳐 둬요. */
export function BodyDayForm({ saved, now, options, usualSleep }: { saved: BodyDay; now: SlotKey | null; options: string[]; usualSleep: number }) {
  const { day, change, error } = useBodyDay(saved);
  const [open, setOpen] = useState<SlotKey | "day" | null>(() => (now && !slotFilled(slotOf(saved, now)) ? now : null));
  // 적은 적이 있는 날이면 펼쳐 둬요
  const [more, setMore] = useState(() => FACTORS.some((f) => saved[f.key] !== null));
  const toggle = (k: SlotKey | "day") => () => setOpen(open === k ? null : k);
  return (
    <div className="flex flex-col gap-2">
      {SLOTS.map((s) => {
        const slot = slotOf(day, s.key);
        return (
          <Fold key={s.key} title={`${s.emoji} ${s.label}`} now={s.key === now} filled={slotFilled(slot)} text={slotFilled(slot) ? slotShort(slot) : "아직 안 적었어요"} open={open === s.key} onToggle={toggle(s.key)}>
            <SlotForm day={day} slot={s.key} onChange={(p) => change(slotPatch(s.key, p))} />
          </Fold>
        );
      })}
      <Fold title="📝 하루" filled={factorsFilled(day)} text={factorsFilled(day) ? factorText(day) : "전날 수면 시간, 한 일"} open={open === "day"} onToggle={toggle("day")}>
        <div className="flex flex-col gap-3.5">
          <Sleep key={day.sleep_min ?? "none"} saved={day.sleep_min} usual={usualSleep} onSave={(sleep_min) => change({ sleep_min })} />
          <DidForm day={day} options={options} past={!now} onChange={change} />
          {!more && (
            <button type="button" onClick={() => setMore(true)} className="flex items-center gap-1 self-start rounded-full px-1 py-2 text-sm font-semibold text-stone-500">
              물 · 카페인 · 스트레스 · 더위도 적기 <ChevronDown className="size-4" />
            </button>
          )}
          {more && FACTORS.map((f) => (
            <div key={f.key} role="group" aria-label={f.label} className="flex items-center gap-2">
              <span className="w-[5.6rem] shrink-0 whitespace-nowrap text-sm font-semibold text-stone-700">
                {f.emoji} {f.label}
              </span>
              <span className="grid min-w-0 flex-1 grid-cols-3 gap-0.5 rounded-2xl bg-brand-50 p-1">
                {f.names.map((n, i) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={day[f.key] === i}
                    onClick={() => change({ [f.key]: day[f.key] === i ? null : i })}
                    className={cx("whitespace-nowrap rounded-xl py-2 text-[13px] font-semibold tracking-tight transition", day[f.key] === i ? "bg-brand-500 text-onbrand" : "text-stone-600")}
                  >
                    {n}
                  </button>
                ))}
              </span>
            </div>
          ))}
          <p className="px-1 text-xs leading-5 text-stone-500">적고 싶은 것만 눌러요. 상대에게는 보이지 않아요.</p>
        </div>
      </Fold>
      {error && (
        <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
          저장하지 못해서 되돌렸어요. 다시 눌러 주세요.
        </p>
      )}
    </div>
  );
}

function Fold({ title, text, now, filled, open, onToggle, children }: { title: string; text: string; now?: boolean; filled: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className={cx("rounded-3xl ring-inset", open ? "ring-2 ring-brand-300" : "bg-brand-50/50 ring-1 ring-brand-100")}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-2.5 px-4 py-3 text-left">
        <span className="shrink-0 whitespace-nowrap text-[15px] font-bold text-stone-800">{title}</span>
        {now && <span className="shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-600">지금</span>}
        <span className="min-w-0 flex-1 break-keep text-[13px] leading-5 text-stone-500"><span className="line-clamp-2">{!open && text}</span></span>
        {filled && !open ? <span className="shrink-0 text-xs font-bold text-brand-600">수정</span> : <ChevronDown className={cx("size-4 shrink-0 text-stone-400 transition", open && "rotate-180")} />}
      </button>
      {open && <div className="px-3 pb-3.5">{children}</div>}
    </div>
  );
}
