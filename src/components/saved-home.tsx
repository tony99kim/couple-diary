"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/** 새 내용이 이보다 늦으면 저장해 둔 화면이라도 누를 수 있게 풀어요 */
const WAIT_MS = 8_000;

const release = () => {
  delete document.documentElement.dataset.saved;
};

/**
 * 앱을 켜면 서비스 워커(public/sw.js)가 지난번 홈을 <html data-saved>로 먼저 보여 줘요. 여기서 바로 새 내용을 불러와요.
 * 그동안은 예전 내용을 보고 누르거나 쓰지 않게 막고 "새로 불러오는 중"을 보여 줘요 (globals.css의 html[data-saved]).
 */
export function SavedHome() {
  const router = useRouter();

  useEffect(() => {
    if (!document.documentElement.dataset.saved) return;
    router.refresh();
    const timer = setTimeout(release, WAIT_MS);
    return () => {
      clearTimeout(timer);
      // 로그인 화면으로 돌려보내졌을 때도 꼭 풀어요
      release();
    };
  }, [router]);

  // 앱을 내릴 때, 만진 게 있으면 홈을 새로 저장해 둬요
  useEffect(() => {
    let touched = false;
    const onTouch = () => {
      touched = true;
    };
    const onHide = () => {
      if (document.visibilityState !== "hidden" || !touched || !navigator.onLine) return;
      touched = false;
      navigator.serviceWorker?.controller?.postMessage("save-home");
    };
    window.addEventListener("pointerdown", onTouch, { passive: true });
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pointerdown", onTouch);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  return (
    <div role="status" className="saved-note pointer-events-none fixed inset-x-0 bottom-28 z-30 justify-center px-4">
      <p className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-stone-500 shadow-soft ring-1 ring-brand-100">새로 불러오는 중…</p>
    </div>
  );
}

/** 홈 안에 둬요. 서버가 홈을 새로 그리면 stamp가 바뀌어서, 새 내용이 온 것을 알고 풀어요. */
export function SavedHomeDone({ stamp }: { stamp: number }) {
  const first = useRef(stamp);
  useEffect(() => {
    if (stamp !== first.current) release();
  }, [stamp]);
  // 새 내용이 오기 전에 다른 화면으로 가도 풀어요
  useEffect(() => release, []);
  return null;
}
