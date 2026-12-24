"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { GuideTips } from "@/components/guide-tips";
import { NoteSheet } from "@/components/note-sheet";
import { guideFor } from "@/lib/guide";
import { leaveOrAsk } from "@/lib/leave-guard";

/** 화면 맨 아래의 작은 "이 화면 사용법". 언제든 다시 볼 수 있어요. */
export function PageHelp({ dot = false }: { dot?: boolean }) {
  const pathname = usePathname();
  const kind = useSearchParams().get("kind");
  const router = useRouter();
  // 다른 화면으로 가면 저절로 닫히게, 어느 화면에서 열었는지 기억해요
  const [openAt, setOpenAt] = useState<string | null>(null);
  const section = guideFor(pathname, kind);
  if (!section) return null;
  const here = `${pathname}?${kind ?? ""}`;
  return (
    <>
      <button type="button" onClick={() => setOpenAt(here)} className="mt-auto inline-flex items-center gap-1.5 self-center rounded-full px-4 py-2 text-xs font-semibold text-stone-500 active:bg-white/70">
        <CircleHelp className="size-4" /> 이 화면 사용법
      </button>
      {openAt === here && (
        <NoteSheet title={`${section.emoji} ${section.title} 사용법`} onClose={() => setOpenAt(null)}>
          <p className="-mt-1 break-keep text-sm leading-6 text-stone-500">{section.intro}</p>
          <GuideTips tips={section.tips.filter((t) => dot || !t.dot)} />
          <button
            type="button"
            onClick={() => {
              setOpenAt(null);
              leaveOrAsk(() => router.push("/guide"));
            }}
            className="shrink-0 rounded-full bg-brand-50 py-3 text-sm font-semibold text-brand-600"
          >
            전체 사용설명서 보기
          </button>
        </NoteSheet>
      )}
    </>
  );
}
