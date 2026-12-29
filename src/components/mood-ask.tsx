"use client";

import { useState, useTransition } from "react";
import { askMood } from "@/app/actions";
import { cx } from "@/components/ui";

/** 상대 마음 카드의 "오늘 어때?" 버튼. 답이 오면 카드가 새 마음으로 바뀌면서 사라져요. */
export function MoodAsk({ asked }: { asked: boolean }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      disabled={asked || pending}
      onClick={() =>
        start(async () => {
          setFailed(false);
          await askMood().catch(() => setFailed(true));
        })
      }
      className={cx(
        "mt-auto w-full whitespace-nowrap rounded-full px-3 py-2.5 text-[13px] font-bold transition active:scale-95",
        asked ? "bg-brand-50 text-brand-600" : "bg-brand-500 text-onbrand disabled:opacity-60",
      )}
    >
      {asked ? "답을 기다려요 💬" : pending ? "물어보는 중…" : failed ? "다시 물어보기" : "오늘 어때?"}
    </button>
  );
}
