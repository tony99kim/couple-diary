"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui";
import { markSiblingMove } from "@/lib/sibling-move";

/** 내용이 적은 위시 아래에 보여 주는 같은 분류의 다른 위시. 바꿔 끼우듯 넘어가서 뒤로가기는 목록으로 가요. */
export function WishOthers({ title, listHref, items }: { title: string; listHref: string; items: { id: string; title: string; liked: boolean }[] }) {
  return (
    <section className="mt-1 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="min-w-0 truncate text-sm font-bold text-stone-500">{title}</h2>
        <Link href={listHref} className="-mr-2 shrink-0 rounded-full px-2 py-2 text-xs font-semibold text-stone-500 active:bg-white/70">
          전체 보기
        </Link>
      </div>
      <Card className="flex flex-col divide-y divide-brand-100/60 !py-1">
        {items.map((i) => (
          <Link key={i.id} href={`/wish/${i.id}`} replace onClick={markSiblingMove} className="flex items-center gap-2 py-3.5">
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-stone-700">{i.title}</span>
            {i.liked && (
              <span role="img" aria-label="둘 다 원해요" className="shrink-0 text-sm text-brand-500">
                ♥
              </span>
            )}
            <ChevronRight className="size-5 shrink-0 text-stone-300" />
          </Link>
        ))}
      </Card>
    </section>
  );
}
