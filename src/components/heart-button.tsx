"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleReaction } from "@/app/actions";
import { cx } from "@/components/ui";

type Props = {
  type: "diary" | "prayer";
  id: string;
  mine: boolean; // 내가 눌렀는지
  theirs: boolean; // 상대가 눌렀는지
  partnerName?: string;
  size?: "sm" | "md";
};

export function HeartButton({ type, id, mine, theirs, partnerName, size = "md" }: Props) {
  const [liked, setLiked] = useOptimistic(mine);
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const toggle = () =>
    start(async () => {
      const want = !liked;
      setLiked(want);
      setFailed(false);
      // 실패하면 하트가 원래대로 돌아가고 이유를 알려 줘요 (그냥 두면 화면 전체가 오류 화면이 돼요)
      await toggleReaction(type, id, want).catch(() => setFailed(true));
    });
  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={toggle}
        aria-label={liked ? "하트 취소" : "하트 보내기"}
        className={cx(
          "inline-flex items-center justify-center rounded-full transition active:scale-90",
          size === "sm" ? "size-8" : "size-10",
          liked ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-brand-400",
        )}
      >
        <Heart className={size === "sm" ? "size-4" : "size-5"} fill={liked ? "currentColor" : "none"} />
      </button>
      {failed && <span role="alert" className="text-[11px] font-semibold text-danger-600">다시 눌러 주세요</span>}
      {theirs && !failed && <span className="text-[11px] font-semibold text-brand-500">{partnerName ?? "상대"}도 ♥</span>}
    </span>
  );
}
