"use client";

import { LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";
import { removePushSubscription } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

/** 이 기기의 알림을 꺼요. 로그아웃한 기기로 일기·기도 알림이 계속 오지 않게. 오래 걸리면 기다리지 않아요. */
async function stopPushOnThisDevice(tellServer: boolean) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  const work = (async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    if (tellServer) await removePushSubscription(sub.endpoint).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  })();
  await Promise.race([work.catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
}

/** 이 기기에 저장해 둔 화면·사진·쓰던 글과 알림을 지워요. 계정을 이미 지웠으면 서버에는 알리지 않아요. */
export async function clearThisDevice(tellServer = true) {
  navigator.serviceWorker?.controller?.postMessage("logout");
  try {
    const mine = ["kept:", "diary-backup:", "note-draft:", "plan-draft:", "plan-text:"];
    for (const k of Object.keys(localStorage)) if (mine.some((m) => k.startsWith(m)) || k === "push-synced") localStorage.removeItem(k);
  } catch {}
  await stopPushOnThisDevice(tellServer);
}

/** 로그아웃: 이 기기에 남은 것도 같이 지워요 */
export function LogoutButton() {
  return (
    <form
      action={async () => {
        await clearThisDevice();
        await logout();
      }}
    >
      <SubmitButton variant="ghost" size="sm" pendingText="로그아웃 중…">
        <LogOut className="size-4" /> 로그아웃
      </SubmitButton>
    </form>
  );
}
