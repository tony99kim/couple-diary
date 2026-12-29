"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui";

/** 함께한 날 카드 안의 기념일 탭 */
export function DdayTabs({ tabs }: { tabs: { label: string; body: ReactNode }[] }) {
  const [at, setAt] = useState(0);
  return (
    <>
      <div className="mb-2 flex gap-2">
        {tabs.map((t, i) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={i === at}
            onClick={() => setAt(i)}
            className={cx(
              "flex-1 whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold transition",
              i === at ? "bg-ink text-onink" : "bg-white/80 text-stone-500 ring-1 ring-brand-100",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs[at].body}
    </>
  );
}
