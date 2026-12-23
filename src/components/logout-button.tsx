"use client";

import { LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";
import { removePushSubscription } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

/** 이 기기의 알림을 꺼요. 로그아웃한 기기로 일기·기도 알림이 계속 오지 않게. 오래 걸리면 기다리지 않아요. */
async function stopPushOnThisDevice() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  const work = (async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await removePushSubscription(sub.endpoint).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  })();
  await Promise.race([work.catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
}

/** 로그아웃: 이 기기에 저장해 둔 화면·사진·쓰던 일기와 알림도 같이 지워요 */
export function LogoutButton() {
  return (
    <form
      action={async () => {
        navigator.serviceWorker?.controller?.postMessage("logout");
        try {
          for (const k of Object.keys(localStorage)) if (k.startsWith("diary-backup:") || k.startsWith("note-draft:") || k === "push-synced") localStorage.removeItem(k);
        } catch {}
        await stopPushOnThisDevice();
        await logout();
      }}
    >
      <SubmitButton variant="ghost" size="sm" pendingText="로그아웃 중…">
        <LogOut className="size-4" /> 로그아웃
      </SubmitButton>
    </form>
  );
}
