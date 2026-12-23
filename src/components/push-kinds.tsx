"use client";

import { useState } from "react";
import { setPushKind } from "@/app/actions";
import { cx } from "@/components/ui";
import { PUSH_KINDS, type PushKind } from "@/lib/push-kinds";

/** 받을 알림 고르기. 누르면 바로 저장돼요. */
export function PushKinds({ off: initial }: { off: string[] }) {
  const [off, setOff] = useState(() => new Set(initial));
  const [busy, setBusy] = useState<Set<PushKind>>(new Set());
  const [error, setError] = useState(false);
  // 다른 기기에서 바꾼 게 들어오면 따라가요. 저장 중일 때는 방금 누른 게 되돌아가 보이지 않게 그대로 둬요.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    if (!busy.size) setOff(new Set(initial));
  }

  const flip = (set: Set<string>, key: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.delete(key);
    else next.add(key);
    return next;
  };
  const toggle = async (key: PushKind) => {
    if (busy.has(key)) return;
    const on = off.has(key);
    setError(false);
    setOff((s) => flip(s, key, on));
    setBusy((s) => new Set(s).add(key));
    try {
      await setPushKind(key, on);
    } catch {
      setOff((s) => flip(s, key, !on));
      setError(true);
    } finally {
      setBusy((s) => {
        const next = new Set(s);
        next.delete(key);
        return next;
      });
    }
  };

  return (
    <div className="mt-4 border-t border-brand-100 pt-4">
      <p className="px-1 text-sm font-semibold text-stone-600">받을 알림 고르기</p>
      <p className="mt-0.5 break-keep px-1 text-xs leading-5 text-stone-500">꺼도 상대의 소식은 앱 오른쪽 위 종에 남아요. 내 모든 기기에 똑같이 적용돼요.</p>
      <ul className="mt-2 flex flex-col">
        {PUSH_KINDS.map((k) => {
          const on = !off.has(k.key);
          return (
            <li key={k.key}>
              <button type="button" role="switch" aria-checked={on} aria-label={k.label} aria-busy={busy.has(k.key)} onClick={() => toggle(k.key)} className="flex w-full items-center gap-3 rounded-2xl px-1 py-2.5 text-left active:bg-brand-50/60">
                <span aria-hidden className="text-lg">{k.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-stone-800">{k.label}</span>
                  <span className="block break-keep text-xs leading-5 text-stone-500">{k.desc}</span>
                </span>
                <span aria-hidden className={cx("flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition", on ? "bg-brand-500" : "bg-stone-200")}>
                  <span className={cx("size-6 rounded-full bg-[#fff] shadow transition", on && "translate-x-5")} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-1 px-1 text-xs font-semibold text-brand-600">
          바꾸지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </div>
  );
}
