"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Lightbulb, X } from "lucide-react";
import { cx } from "@/components/ui";

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const keyOf = (id: string) => `tip:${id}`;
function unseen(id: string) {
  try {
    return !localStorage.getItem(keyOf(id));
  } catch {
    return false;
  }
}
/** 안드로이드에 설치한 앱으로 보고 있는지 */
const inAndroidApp = () => /Android/i.test(navigator.userAgent) && window.matchMedia("(display-mode: standalone)").matches;

/** 처음 쓸모 있을 때 한 줄로 알려 주고, 닫으면 이 기기에서 다시 안 나와요. 다시 볼 땐 "이 화면 사용법"에서 봐요. */
export function Tip({ id, androidApp, className, children }: { id: string; androidApp?: boolean; className?: string; children: ReactNode }) {
  const show = useSyncExternalStore(subscribe, () => unseen(id) && (!androidApp || inAndroidApp()), () => false);
  if (!show) return null;
  return (
    <div className={cx("flex items-start gap-2 rounded-2xl bg-amber-50 py-2 pl-3.5 pr-1.5 text-[13px] leading-5 text-amber-700", className)}>
      <Lightbulb className="mt-1.5 size-4 shrink-0" />
      <p className="min-w-0 flex-1 break-keep py-1">{children}</p>
      <button
        type="button"
        aria-label="도움말 닫기"
        onClick={() => {
          try {
            localStorage.setItem(keyOf(id), "1");
          } catch {}
          listeners.forEach((l) => l());
        }}
        className="flex size-8 shrink-0 items-center justify-center rounded-full"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
