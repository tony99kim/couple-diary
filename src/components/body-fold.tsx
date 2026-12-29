import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "@/components/ui";

/** 홈의 컨디션 창 아래에 두는 하루 기록: 한 줄로 접어 두고, 적고 싶을 때만 펼쳐요 */
export function BodyFold({ title, text, open, onToggle, children }: { title: string; text: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-brand-50/50 ring-1 ring-inset ring-brand-100">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-2.5 px-4 py-3 text-left">
        <span className="shrink-0 text-sm font-bold text-stone-800">{title}</span>
        <span className="min-w-0 flex-1 break-keep text-[13px] leading-5 text-stone-500">{!open && text}</span>
        <ChevronDown className={cx("size-4 shrink-0 text-stone-400 transition", open && "rotate-180")} />
      </button>
      {open && <div className="px-3 pb-3.5">{children}</div>}
    </div>
  );
}
