"use client";

import { cx, inputClass } from "@/components/ui";
import { INFO_LABELS, NOTE_KINDS, NOTE_KIND_KEYS, NOTE_LABEL_MAX, type NoteKind } from "@/lib/notes";

export function KindChips({ value, onChange }: { value: NoteKind; onChange: (k: NoteKind) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {NOTE_KIND_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={cx(
            "whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold transition",
            value === k ? "bg-ink text-onink" : "bg-brand-50/70 text-stone-500",
          )}
        >
          {NOTE_KINDS[k].emoji} {NOTE_KINDS[k].label}
        </button>
      ))}
    </div>
  );
}

/** "알아둘 것"의 이름: 자주 쓰는 건 누르고, 없으면 직접 적어요 */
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
