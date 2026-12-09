"use client";

import { LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";
import { SubmitButton } from "@/components/submit-button";

/** 로그아웃: 이 기기에 저장해 둔 화면·사진·쓰던 일기도 같이 지워요 */
export function LogoutButton() {
  return (
    <form
      action={logout}
      onSubmit={() => {
        navigator.serviceWorker?.controller?.postMessage("logout");
        try {
          for (const k of Object.keys(localStorage)) if (k.startsWith("diary-backup:") || k === "push-synced") localStorage.removeItem(k);
        } catch {}
      }}
    >
      <SubmitButton variant="ghost" size="sm">
        <LogOut className="size-4" /> 로그아웃
      </SubmitButton>
    </form>
  );
}
