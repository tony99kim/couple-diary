"use client";

import { SubmitButton } from "@/components/submit-button";
import { useBottomBar } from "@/lib/bottom-bar";

/** 마음 공유하기: 기분만 고르고 바로 누를 수 있게, 적는 동안 화면 아래에 떠 있어요 */
export function MoodSave() {
  useBottomBar(true);
  return (
    <SubmitButton size="lg" pendingText="공유하는 중…" className="sticky bottom-24 z-10">
      마음 공유하기
    </SubmitButton>
  );
}
