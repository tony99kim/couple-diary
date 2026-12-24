"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import { Card, cx } from "@/components/ui";

const KEY = "start-card";
type InstallEvent = Event & { prompt: () => Promise<unknown> };
type Phone = "android" | "ios" | null;
type Device = { phone: Phone; installed: boolean; canPush: boolean; push: boolean; prompt: InstallEvent | null };

async function readDevice(): Promise<Device> {
  const ua = navigator.userAgent;
  const phone: Phone = /Android/i.test(ua) ? "android" : /iPhone|iPad/.test(ua) ? "ios" : null;
  const canPush = "serviceWorker" in navigator && "PushManager" in window;
  let push = false;
  if (canPush) {
    const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    push = !!(await reg?.pushManager.getSubscription().catch(() => null));
  }
  return {
    phone,
    canPush,
    push,
    installed: window.matchMedia("(display-mode: standalone)").matches,
    prompt: (window as { __install?: InstallEvent }).__install ?? null,
  };
}

/** 홈 맨 위의 "처음이라면": 다 하거나 닫으면 이 기기에서 다시 안 나와요 */
export function StartCard({ hasMood }: { hasMood: boolean }) {
  const [device, setDevice] = useState<Device | null>(null);
  const [howTo, setHowTo] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = () => {
      try {
        if (localStorage.getItem(KEY)) return;
      } catch {
        return;
      }
      void readDevice().then((d) => alive && setDevice(d));
    };
    check();
    window.addEventListener("install-ready", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      window.removeEventListener("install-ready", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  const close = useCallback(() => {
    try {
      localStorage.setItem(KEY, "done");
    } catch {}
    setDevice(null);
  }, []);

  const steps = device
    ? [
        ...(device.phone ? [{ key: "install", label: "휴대폰에 앱으로 설치하기", done: device.installed }] : []),
        // 아이폰은 설치한 앱에서만 알림을 켤 수 있어요
        ...(device.canPush || device.phone === "ios" ? [{ key: "push", label: "알림 켜기", done: device.push, href: "/settings#push" }] : []),
        { key: "mood", label: "지금 내 마음 남기기", done: hasMood, href: "/mood" },
      ]
    : [];
  const left = steps.filter((s) => !s.done).length;
  const finished = steps.length > 0 && left === 0;
  useEffect(() => {
    if (!finished) return;
    try {
      localStorage.setItem(KEY, "done");
    } catch {}
  }, [finished]);
  if (!device || left === 0) return null;

  const install = async () => {
    if (!device.prompt) return setHowTo((v) => !v);
    // 설치 창은 한 번만 띄울 수 있어서, 닫으면 직접 설치하는 방법을 보여 줘요
    await device.prompt.prompt().catch(() => {});
    (window as { __install?: InstallEvent }).__install = undefined;
    setDevice({ ...device, prompt: null });
  };
  const row = "flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left active:bg-brand-50/60";

  return (
    <Card className="py-4">
      <div className="mb-1 flex items-center gap-2 px-2">
        <h2 className="flex-1 text-[15px] font-bold text-stone-800">처음이라면 이것부터 해 봐요</h2>
        <button type="button" aria-label="닫기" onClick={close} className="-mr-2 flex size-9 items-center justify-center rounded-full text-stone-400">
          <X className="size-4" />
        </button>
      </div>
      <ul>
        {steps.map((s) => {
          const inner = (
            <>
              <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-full", s.done ? "bg-brand-500 text-onbrand" : "ring-2 ring-inset ring-brand-200")}>
                {s.done && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className={cx("min-w-0 flex-1 text-[15px] font-semibold", s.done ? "text-stone-400" : "text-stone-700")}>{s.label}</span>
              {!s.done && <ChevronRight className="size-4 text-stone-300" />}
            </>
          );
          return (
            <li key={s.key}>
              {s.done ? (
                <div className={row}>{inner}</div>
              ) : "href" in s && s.href ? (
                <Link href={s.href} className={row}>
                  {inner}
                </Link>
              ) : (
                <button type="button" onClick={install} className={row}>
                  {inner}
                </button>
              )}
              {s.key === "install" && howTo && !s.done && (
                <p className="mb-1 ml-11 break-keep text-[13px] leading-5 text-stone-500">
                  {device.phone === "ios" ? "Safari 아래쪽 공유 버튼을 누르고 ‘홈 화면에 추가’를 골라요." : "Chrome 오른쪽 위 ⋮ 메뉴에서 ‘홈 화면에 추가’나 ‘앱 설치’를 골라요."}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <Link href="/guide" className="mt-1 block px-2 py-1 text-xs font-semibold text-stone-500">
        사용설명서는 오른쪽 위 ☰에서 언제든 볼 수 있어요
      </Link>
    </Card>
  );
}
