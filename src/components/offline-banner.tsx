"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { savePushSubscription } from "@/app/actions";

const SYNC_KEY = "push-synced";

/** 알림이 켜져 있으면 앱을 열 때 구독을 서버와 맞춰요. 서버에서 지워졌거나 휴대폰이 구독을 바꿨어도 다시 살아나요. */
async function syncPush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  if (Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  // 같은 구독이면 하루에 한 번만 확인해요
  const last = JSON.parse(localStorage.getItem(SYNC_KEY) ?? "null") as { endpoint: string; at: number } | null;
  if (last && last.endpoint === sub.endpoint && Date.now() - last.at < 12 * 60 * 60 * 1000) return;
  await savePushSubscription(JSON.parse(JSON.stringify(sub)));
  localStorage.setItem(SYNC_KEY, JSON.stringify({ endpoint: sub.endpoint, at: Date.now() }));
}

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    // 서비스 워커 등록 (오프라인 화면, 알림)
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => syncPush())
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  if (!offline) return null;
  return (
    <div className="fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex justify-center px-4">
      <p className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-onink shadow-soft">
        <WifiOff className="size-4" /> 인터넷이 끊겼어요. 최근에 본 화면만 보여요.
      </p>
    </div>
  );
}
