"use client";

import { cx, inputClass } from "@/components/ui";
import { INFO_LABELS, NOTE_LABEL_MAX, type KindItem, type NoteKind } from "@/lib/notes";

/** 숨긴 분류는 빼고 보여 줘요. 지금 고른 분류는 숨겼어도 보여요. */
export function KindChips({ kinds, value, onChange }: { kinds: KindItem[]; value: NoteKind; onChange: (k: NoteKind) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {kinds
        .filter((k) => !k.hidden || k.key === value)
        .map((k) => (
          <button
            key={k.key}
            type="button"
            aria-pressed={value === k.key}
            onClick={() => onChange(k.key)}
            className={cx("whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold transition", value === k.key ? "bg-ink text-onink" : "bg-brand-50/70 text-stone-500")}
          >
            {k.emoji} {k.label}
          </button>
        ))}
    </div>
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
