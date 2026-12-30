"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { cx } from "@/components/ui";
import { useBottomBar } from "@/lib/bottom-bar";

/** 하단 메뉴 바로 위, 본문 폭의 오른쪽 끝 */
export const fabPlace = "pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-20 mx-auto flex max-w-md flex-col items-end gap-2 px-5 md:max-w-2xl md:px-8";
export const fabClass = "pointer-events-auto flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-full bg-brand-500 px-4 font-semibold text-onbrand shadow-[0_8px_20px_-6px_rgb(236_90_126/0.7)] active:scale-95";

/** 새로 적는 + 버튼. 일기, 노트, 일정, 위시에서 같은 자리예요. 여러 개 고르는 중에는 숨어요 (globals.css의 add-fab). */
export function AddFab({ label, href, onClick }: { label: string } & ({ href: string; onClick?: never } | { href?: never; onClick: () => void })) {
  useBottomBar(true);
  const plus = <Plus className="size-6" strokeWidth={2.5} />;
  return (
    <div className={cx("add-fab", fabPlace)}>
      {href ? (
        <Link href={href} aria-label={label} className={fabClass}>
          {plus}
        </Link>
      ) : (
        <button type="button" aria-label={label} onClick={onClick} className={fabClass}>
          {plus}
        </button>
      )}
    </div>
  );
}
