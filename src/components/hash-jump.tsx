"use client";

import { useEffect } from "react";

/**
 * 주소 끝의 #칸으로 내려가요. 내용을 불러오기 전에는 그 칸이 없어서 Next.js가 내려가지 못해요. 불러온 내용 안에 넣어 두세요.
 * 알림 칸처럼 뒤늦게 길어지면 밀려나서, 처음 1초 동안은 크기가 바뀔 때마다 다시 맞춰요. 그 전에 화면을 만지면 그만둬요.
 */
export function HashJump() {
  useEffect(() => {
    const el = document.getElementById(window.location.hash.slice(1));
    if (!el) return;
    const seen = new ResizeObserver(() => el.scrollIntoView({ block: "start" }));
    seen.observe(el);
    const stop = () => {
      seen.disconnect();
      clearTimeout(timer);
      window.removeEventListener("pointerdown", stop);
    };
    const timer = setTimeout(stop, 1000);
    window.addEventListener("pointerdown", stop, { passive: true });
    return stop;
  }, []);
  return null;
}
