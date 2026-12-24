"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ScrollRow } from "@/components/scroll-row";
import { cx } from "@/components/ui";

/** 상단 세그먼트 탭 (링크 기반). 고른 탭이 옆으로 가려져 있으면 보이는 곳까지 밀어 줘요. */
export function Segments({ items }: { items: { href: string; label: ReactNode; active: boolean }[] }) {
  return (
    <ScrollRow className="-mx-5" rowClassName="px-5" follow={items.find((it) => it.active)?.href}>
      <div className="flex w-max gap-2">
        {items.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            scroll={false}
            aria-current={it.active ? "page" : undefined}
            className={cx(
              "whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition",
              it.active ? "bg-ink text-onink" : "bg-white/80 text-stone-500 ring-1 ring-brand-100",
            )}
          >
            {it.label}
          </Link>
        ))}
      </div>
    </ScrollRow>
  );
}
