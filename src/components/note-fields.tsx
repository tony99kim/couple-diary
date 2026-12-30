"use client";

import { ScrollRow } from "@/components/scroll-row";
import { cx, inputClass } from "@/components/ui";
import { INFO_LABELS, NOTE_LABEL_MAX, type KindItem, type NoteKind } from "@/lib/notes";

/** 숨긴 분류는 빼고 보여 줘요. 지금 고른 분류는 숨겼어도 보여요. */
export function KindChips({ kinds, value, onChange }: { kinds: KindItem[]; value: NoteKind; onChange: (k: NoteKind) => void }) {
  return (
    <ScrollRow className="-mx-5 shrink-0" rowClassName="flex gap-1.5 px-5" follow={value}>
      {kinds
        .filter((k) => !k.hidden || k.key === value)
        .map((k) => (
          <button
            key={k.key}
            type="button"
            aria-current={value === k.key || undefined}
            onClick={() => onChange(k.key)}
            className={cx("shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold transition", value === k.key ? "bg-ink text-onink" : "bg-brand-50/70 text-stone-500")}
          >
            {k.emoji} {k.label}
          </button>
        ))}
    </ScrollRow>
  );
}

/** 상대에게 보여줄지 켜고 끄는 스위치. 꺼져 있으면 나만 봐요. */
export function ShowSwitch({ on, partnerName, label = `${partnerName}에게 보여주기`, onChange }: { on: boolean; partnerName: string; label?: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full shrink-0 items-center justify-between gap-3 px-1 py-1 text-left">
      <span className="min-w-0 truncate text-[15px] font-semibold text-stone-800">{label}</span>
      <span aria-hidden className={cx("flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition", on ? "bg-brand-500" : "bg-stone-200")}>
        <span className={cx("size-6 rounded-full bg-[#fff] shadow transition", on && "translate-x-5")} />
      </span>
    </button>
  );
}

/** "제목 붙은 글"의 제목: 자주 쓰는 건 누르고, 없으면 직접 적어요 */
export function LabelPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={NOTE_LABEL_MAX}
        aria-label="무엇에 대한 건지"
        placeholder="무엇에 대한 건지 (선택)"
        className={inputClass}
      />
      <div className="flex flex-wrap gap-1.5">
        {INFO_LABELS.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={value === l}
            onClick={() => onChange(value === l ? "" : l)}
            className={cx("whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition", value === l ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-500")}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
