"use client";

import { useState } from "react";
import { NEEDS, parseNeeds } from "@/lib/mood";
import { cx, inputClass } from "@/components/ui";

const PRESETS = ["보고 싶어", "회의 중이라 답장 늦어", "퇴근하고 싶다", "운동 중", "집 가는 중", "곧 잘 거야"];

/** 한마디: 직접 적거나, 아래 말을 눌러 채워요 */
export function MoodText({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <input name="mood_text" aria-label="한마디" value={value} onChange={(e) => setValue(e.target.value)} maxLength={100} placeholder="예: 회의 지옥… 퇴근하고 싶다" className={inputClass} />
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={value === p}
            onClick={() => setValue(value === p ? "" : p)}
            className={cx("whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold transition active:scale-95", value === p ? "bg-brand-500 text-onbrand" : "bg-stone-100 text-stone-500")}
          >
            {p}
          </button>
        ))}
      </div>
    </>
  );
}

/** "이거 필요해" 칩: 여러 개 고를 수 있고, 다시 누르면 풀려요 */
export function NeedPicker({ initial }: { initial: string | null }) {
  const [value, setValue] = useState<string[]>(parseNeeds(initial).map((n) => n.key));
  return (
    <div className="flex flex-wrap gap-2">
      <input type="hidden" name="mood_need" value={value.join(",")} />
      {NEEDS.map((n) => {
        const on = value.includes(n.key);
        return (
          <button
            key={n.key}
            type="button"
            aria-pressed={on}
            onClick={() => setValue((v) => (on ? v.filter((k) => k !== n.key) : [...v, n.key]))}
            className={cx(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-95",
              on ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-600 ring-1 ring-brand-100",
            )}
          >
            <span>{n.emoji}</span>
            {n.label}
          </button>
        );
      })}
    </div>
  );
}

/** 1~5 게이지. 같은 칸을 다시 누르면 비워요 */
export function GaugePicker({ name, label, icon, initial }: { name: string; label: string; icon: string; initial: number | null }) {
  const [value, setValue] = useState(initial ?? 0);
  return (
    <div className="flex items-center gap-3">
      <input type="hidden" name={name} value={value || ""} />
      <span className="w-16 shrink-0 whitespace-nowrap text-sm font-semibold text-stone-600">
        {icon} {label}
      </span>
      <div className="grid flex-1 grid-cols-5 gap-1.5" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${label} ${n}`}
            onClick={() => setValue(value === n ? 0 : n)}
            className={cx("h-7 rounded-full transition active:scale-95", n <= value ? "bg-brand-400" : "bg-stone-100")}
          />
        ))}
      </div>
      <span className="w-6 shrink-0 text-right text-xs font-bold text-stone-400">{value || "-"}</span>
    </div>
  );
}
