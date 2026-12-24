"use client";

import { useEffect, useState } from "react";

/** 적는 칸이 글자 수 상한까지 차면 알려 줘요. 긴 글을 붙여넣으면 넘친 만큼 휴대폰이 말없이 잘라서, 모르고 저장하기 쉬워요. */
export function LimitNotice() {
  const [max, setMax] = useState<number | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onInput = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return;
      if (el.maxLength <= 0) return;
      clearTimeout(timer);
      if (el.value.length < el.maxLength) return setMax(null);
      setMax(el.maxLength);
      timer = setTimeout(() => setMax(null), 4000);
    };
    document.addEventListener("input", onInput);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("input", onInput);
    };
  }, []);
  // 키보드에 가리지 않게 위쪽에, 적는 창(z-50)보다 앞에 띄워요
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] flex justify-center px-4">
      {max !== null && (
        <p className="break-keep rounded-full bg-ink px-4 py-2 text-center text-sm font-semibold text-onink shadow-soft">
          {max.toLocaleString("ko-KR")}자까지 적을 수 있어요. 넘친 글은 들어가지 않았어요.
        </p>
      )}
    </div>
  );
}
