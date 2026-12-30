"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { WishForm } from "@/components/wish-add";
import type { WishKind, WishKindMeta } from "@/lib/wish";
import { Card, cx } from "@/components/ui";

/** 공유받은 링크를 어느 목록에 넣을지 고르고 바로 추가해요 */
export function ShareAdd({ initial, kinds }: { initial: { title: string; url: string }; kinds: { key: WishKind; meta: WishKindMeta }[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<WishKind>(() => (kinds.find((k) => k.key === "place") ?? kinds[0]).key);
  const { meta } = kinds.find((k) => k.key === kind) ?? kinds[0];
  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="px-1 text-sm font-semibold text-stone-600">어디에 담을까요?</p>
        <div className="grid grid-cols-2 gap-2">
          {kinds.map(({ key: k, meta: m }) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cx(
                "whitespace-nowrap rounded-2xl py-3 text-sm font-semibold transition active:scale-[0.98]",
                kind === k ? "bg-ink text-onink" : "bg-white/80 text-stone-500 ring-1 ring-brand-100",
              )}
            >
              {m.emoji} {m.label}
            </button>
          ))}
        </div>
      </div>
      <Card>
        <WishForm kind={kind} meta={meta} initial={initial} shared onAdded={() => router.replace(`/wish?kind=${kind}`)} />
      </Card>
    </>
  );
}
