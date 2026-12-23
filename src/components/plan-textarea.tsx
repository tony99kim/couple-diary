"use client";

import { useRef, useState } from "react";
import { Split } from "lucide-react";
import { cx, inputClass } from "@/components/ui";
import { PLAN_MAX, addOption } from "@/lib/plan";

type Props = { id?: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string };

/** 일정을 글로 적는 칸. 버튼을 누르면 커서 자리에 A안·B안 줄이, 이미 나눈 곳에서는 C안, D안…이 이어서 들어가요. */
export function PlanTextarea({ id, value, onChange, placeholder, className }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState<number | null>(null); // 아직 누른 적이 없으면 맨 끝
  const { option } = addOption(value, caret ?? value.length);
  const split = () => {
    const el = ref.current;
    if (!el) return;
    const next = addOption(value, caret ?? value.length);
    if (next.text === value || next.text.length > PLAN_MAX.text) return;
    onChange(next.text);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(next.caret, next.caret);
      setCaret(next.caret);
    });
  };
  return (
    <>
      <textarea
        ref={ref}
        id={id}
        aria-label={id ? undefined : "일정 글"}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setCaret(e.target.selectionStart);
        }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        // 줄바꿈만 남아 있으면 비워서 예시가 다시 보이게
        onBlur={() => value && !value.trim() && onChange("")}
        maxLength={PLAN_MAX.text}
        placeholder={placeholder}
        className={cx(inputClass, "field-sizing-content resize-none leading-6", className)}
      />
      <button type="button" onClick={split} className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-brand-50 px-3.5 py-2 text-sm font-semibold text-brand-600 active:bg-brand-100">
        <Split className="size-4" /> {option ? `${option}안 추가` : "A안/B안 나누기"}
      </button>
    </>
  );
}
