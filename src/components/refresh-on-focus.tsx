"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** 앱을 다시 열면 화면을 새로 불러와요. 실시간에 넣지 않는 비공개 표를 쓰는 화면용이에요. */
export function RefreshOnFocus() {
  const router = useRouter();
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);
  return null;
}
