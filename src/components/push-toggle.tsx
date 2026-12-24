"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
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
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const check = async () => {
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
    };
    void check();
    // 기기 설정에서 알림을 허용하고 돌아오면 바로 다시 확인해요
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error("알림 키가 아직 설정되지 않았어요.");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setHint("아직 휴대폰에서 알림이 막혀 있어요. 앱을 지우고 Chrome에서 다시 설치하면 허용 창이 새로 떠요.");
        return setState("denied");
      }
      setHint(null);
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });
      await savePushSubscription(JSON.parse(JSON.stringify(sub)));
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : "알림을 켜지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setError("알림을 끄지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const msg: Record<State, string> = {
    loading: "확인 중…",
    unsupported: "이 브라우저는 알림을 지원하지 않아요.",
    "ios-install": "아이폰은 Safari 공유 버튼 → '홈 화면에 추가'로 설치한 뒤 거기서 켜 주세요.",
    denied: "알림이 차단돼 있어요. 휴대폰 설정 → 애플리케이션 → 오늘의 우리 → 알림에서 허용한 뒤 아래 버튼을 눌러 주세요.",
    off: "이 기기는 알림이 꺼져 있어요. 켜면 아래에서 고른 소식을 받아요.",
    on: "알림이 켜져 있어요 🔔",
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="px-1 text-sm text-stone-500">{msg[state]}</p>
      {hint && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-700">{hint}</p>}
      {error && <p role="alert" className="px-1 text-sm font-semibold text-danger-600">{error}</p>}
      {state === "off" && (
        <Button size="lg" disabled={busy} onClick={enable}>
          🔔 알림 켜기
        </Button>
      )}
      {state === "denied" && (
        <Button size="lg" variant="soft" disabled={busy} onClick={enable}>
          허용했어요, 다시 켜기
        </Button>
      )}
      {state === "on" && (
        <div className="flex gap-2">
          <Button variant="soft" className="flex-1" disabled={busy} onClick={() => sendTestPush()}>
            테스트 알림
          </Button>
          <Button variant="neutral" className="flex-1" disabled={busy} onClick={disable}>
            알림 끄기
          </Button>
        </div>
      )}
    </div>
  );
}
