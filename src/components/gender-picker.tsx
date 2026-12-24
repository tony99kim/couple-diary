"use client";

import { useOptimistic, useState, useTransition } from "react";
import { saveGender } from "@/app/actions";
import { cx } from "@/components/ui";
import type { Gender } from "@/lib/data";

const OPTIONS: { v: Gender; label: string }[] = [
  { v: "f", label: "여자" },
  { v: "m", label: "남자" },
];

/** 성별 고르기. 누르면 바로 저장돼요. */
export function GenderPicker({ value }: { value: Gender | null }) {
  const [shown, setShown] = useOptimistic(value);
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const pick = (v: Gender) => {
    if (pending || v === value) return;
    setError(false);
    start(async () => {
      setShown(v);
      await saveGender(v).catch(() => setError(true));
    });
  };
  return (
    <>
      <div role="radiogroup" aria-label="성별" className="grid grid-cols-2 gap-1 rounded-full bg-stone-50 p-1">
        {OPTIONS.map(({ v, label }) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={shown === v}
            onClick={() => pick(v)}
            className={cx("rounded-full py-2.5 text-sm font-semibold transition", shown === v ? "bg-brand-500 text-onbrand" : "text-stone-500")}
          >
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-1 px-1 text-xs font-semibold text-danger-600">
          저장하지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </>
  );
}
