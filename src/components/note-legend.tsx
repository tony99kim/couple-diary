import { Lock } from "lucide-react";

/** 💌와 자물쇠가 무슨 뜻인지 한 줄로 */
export function NoteLegend({ open, lock }: { open: string; lock: string }) {
  return (
    <p className="-my-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold text-stone-500">
      <span>💌 {open}</span>
      <span className="flex items-center gap-1">
        <Lock className="size-3" /> {lock}
      </span>
    </p>
  );
}
