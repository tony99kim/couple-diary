"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { saveCycleSettings } from "@/app/cycle-actions";
import { BodyFold } from "@/components/body-fold";
import { cx } from "@/components/ui";
import { SLEEP_MAX, SLEEP_STEP, sleepText } from "@/lib/body";

/** 누르고 있으면 이만큼 기다렸다가 빨리 바뀌어요 */
const HOLD_WAIT = 400;
const HOLD_EVERY = 70;

/** 잠: 평소 시간이 먼저 보이고, 저장을 눌러야 적은 것이 돼요 */
export function Sleep({ saved, usual, ask, bare, onSave }: { saved: number | null; usual: number; /** 홈의 아침 창: 물어보는 글을 위에 따로 */ ask?: boolean; /** 접는 칸 안: 묻는 글과 바탕 없이 */ bare?: boolean; onSave: (min: number | null) => void }) {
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
    <div role="group" aria-label="어젯밤 잠" className={cx(!bare && "rounded-2xl bg-brand-50/60 p-3")}>
      {ask && !bare && <p className="mb-2 px-1 text-sm font-semibold text-stone-700">😴 어젯밤 몇 시간 잤어요?</p>}
      <div className={cx("flex items-center gap-2", ask && "justify-center gap-4")}>
        {!ask && <span className="min-w-0 flex-1 whitespace-nowrap text-sm font-semibold text-stone-700">😴 잠</span>}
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

/** 홈의 점심·저녁 창 아래에 접어 두는 잠. 아침에 못 적은 날에만 나와요. 저장하면 다시 접혀요. */
export function SleepFold({ saved, usual, onSave }: { saved: number | null; usual: number; onSave: (min: number | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <BodyFold title="😴 어젯밤 잠" text={saved === null ? "아직 안 적었어요" : sleepText(saved)} open={open} onToggle={() => setOpen(!open)}>
      <Sleep
        key={saved ?? "none"}
        ask
        bare
        saved={saved}
        usual={usual}
        onSave={(min) => {
          onSave(min);
          setOpen(false);
        }}
      />
    </BodyFold>
  );
}
