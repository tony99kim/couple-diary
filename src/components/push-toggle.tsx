"use client";

import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "loading" | "unsupported" | "ios-install" | "off" | "on" | "denied";

export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const isIOS = /iPhone|iPad/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setState(isIOS && !standalone ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })();
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error("알림 키가 아직 설정되지 않았어요.");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });
      await savePushSubscription(JSON.parse(JSON.stringify(sub)));
      setState("on");
    } catch (e) {
      alert(e instanceof Error ? e.message : "알림을 켜지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
    setBusy(false);
  }

  const msg: Record<State, string> = {
    loading: "확인 중…",
    unsupported: "이 브라우저는 알림을 지원하지 않아요.",
    "ios-install": "아이폰은 Safari 공유 버튼 → '홈 화면에 추가'로 설치한 뒤 거기서 켜 주세요.",
    denied: "알림이 차단돼 있어요. 기기 설정에서 이 앱의 알림을 허용해 주세요.",
    off: "새 일기·댓글·기도, 밤 9시 반 기도 알림을 받아요.",
    on: "알림이 켜져 있어요 🔔",
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-stone-500">{msg[state]}</p>
      {state === "off" && (
        <button disabled={busy} onClick={enable} className="rounded-xl bg-rose-400 py-2 font-semibold text-white disabled:opacity-60">
          🔔 알림 켜기
        </button>
      )}
      {state === "on" && (
        <div className="flex gap-2">
          <button disabled={busy} onClick={() => sendTestPush()} className="flex-1 rounded-xl bg-rose-50 py-2 text-rose-500">
            테스트 알림
          </button>
          <button disabled={busy} onClick={disable} className="flex-1 rounded-xl bg-stone-100 py-2 text-stone-500">
            알림 끄기
          </button>
        </div>
      )}
    </div>
  );
}
