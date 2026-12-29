"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { saveCycleSettings } from "@/app/cycle-actions";
import { DidForm } from "@/components/body-did";
import { SlotForm } from "@/components/body-slot";
import { cx } from "@/components/ui";
import { FACTORS, SLEEP_MAX, SLEEP_STEP, SLOTS, factorText, factorsFilled, slotFilled, slotOf, slotPatch, slotShort, sleepText, type BodyDay, type SlotKey } from "@/lib/body";
import { useBodyDay } from "@/lib/use-body-day";

/** 하루의 컨디션: 아침, 점심, 저녁과 하루에 한 번 적는 것. now가 있으면 그때가 아직 비었을 때 펼쳐 둬요. */
export function BodyDayForm({ saved, now, options, usualSleep, partnerName }: { saved: BodyDay; now: SlotKey | null; options: string[]; usualSleep: number; partnerName: string }) {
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
            <SlotForm day={day} slot={s.key} partnerName={partnerName} onChange={(p) => change(slotPatch(s.key, p))} />
          </Fold>
        );
      })}
      <Fold title="📝 하루" filled={factorsFilled(day)} text={factorsFilled(day) ? factorText(day) : "잠, 한 일"} open={open === "day"} onToggle={toggle("day")}>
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

/** 누르고 있으면 이만큼 기다렸다가 빨리 바뀌어요 */
const HOLD_WAIT = 400;
const HOLD_EVERY = 70;

/** 잠: 평소 시간이 먼저 보이고, 저장을 눌러야 적은 것이 돼요 */
function Sleep({ saved, usual, onSave }: { saved: number | null; usual: number; onSave: (min: number | null) => void }) {
  const [min, setMin] = useState(saved ?? usual);
  const [usualSaved, setUsualSaved] = useState<"no" | "yes" | "failed">("no");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const step = (n: number) => setMin((m) => Math.min(SLEEP_MAX, Math.max(0, m + n * SLEEP_STEP)));
  const hold = (n: number) => {
    stop();
    step(n);
    const again = () => {
      step(n);
      timer.current = setTimeout(again, HOLD_EVERY);
    };
    timer.current = setTimeout(again, HOLD_WAIT);
  };
  const stepper = (n: number, label: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => e.button === 0 && hold(n)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      // 키보드로 누를 때 (손가락이나 마우스는 위에서 이미 바꿨어요)
      onClick={(e) => e.detail === 0 && step(n)}
      className="flex size-11 shrink-0 touch-manipulation select-none items-center justify-center rounded-full bg-brand-100 text-brand-600 transition [-webkit-touch-callout:none] active:scale-95"
    >
      {icon}
    </button>
  );
  const same = saved === min;
  return (
    <div role="group" aria-label="어젯밤 잠" className="rounded-2xl bg-brand-50/60 p-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 whitespace-nowrap text-sm font-semibold text-stone-700">😴 잠</span>
        {stepper(-1, "10분 줄이기", <Minus className="size-5" strokeWidth={2.5} />)}
        <span aria-live="polite" className="w-[6.4rem] whitespace-nowrap text-center text-base font-extrabold tracking-tight text-stone-900">
          {sleepText(min)}
        </span>
        {stepper(1, "10분 늘리기", <Plus className="size-5" strokeWidth={2.5} />)}
      </div>
      <button
        type="button"
        disabled={same}
        onClick={() => onSave(min)}
        className={cx("mt-2.5 w-full rounded-full py-2.5 text-sm font-semibold transition", same ? "bg-white text-stone-500 ring-1 ring-inset ring-brand-100" : "bg-brand-500 text-onbrand active:scale-[0.98]")}
      >
        {same ? "저장했어요" : `${sleepText(min)}으로 저장하기`}
      </button>
      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 text-xs text-stone-500">
        {saved === null && min === usual && <span className="py-1.5">다르면 − + 로 10분씩, 꾹 누르면 빨리 바뀌어요</span>}
        {min !== usual && usualSaved !== "yes" && (
          <button
            type="button"
            onClick={async () => {
              const r = await saveCycleSettings({ usual_sleep: min }).catch(() => ({ ok: false }));
              setUsualSaved(r.ok ? "yes" : "failed");
            }}
            className="py-1.5 font-semibold text-brand-600"
          >
            {usualSaved === "failed" ? "바꾸지 못했어요. 다시 누르기" : `평소 시간을 ${sleepText(min)}으로`}
          </button>
        )}
        {saved !== null && (
          <button type="button" onClick={() => onSave(null)} className="py-1.5 font-semibold text-stone-500">
            비우기
          </button>
        )}
      </div>
    </div>
  );
}
