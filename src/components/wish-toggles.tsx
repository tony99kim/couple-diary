"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { likeWish, reserveGift } from "@/app/actions";
import { cx } from "@/components/ui";

/** 자세히 보기의 "나도 가고 싶어 ♥" (상대가 넣은 것). want는 "가고"·"먹고" 같은 말이에요. */
export function LikeRow({ id, liked, byText, want }: { id: string; liked: boolean; byText: string; want: string }) {
  return (
    <Toggle
      initial={liked}
      run={(on) => likeWish(id, on)}
      render={(on) => (
        <>
          <Heart className={cx("size-6 shrink-0 transition", on ? "fill-brand-500 text-brand-500" : "text-brand-200")} />
          <p className="flex-1 text-sm font-semibold text-stone-600">
            {on ? `♥ 둘 다 ${want} 싶어요` : byText}
          </p>
        </>
      )}
      label={(on) => (on ? "취소" : `나도 ${want} 싶어`)}
    />
  );
}

/** 상대의 받고 싶은 선물을 몰래 찜 (나에게만 보여요) */
export function ReserveRow({ id, reserved, partnerName }: { id: string; reserved: boolean; partnerName: string }) {
  return (
    <Toggle
      initial={reserved}
      run={(want) => reserveGift(id, want)}
      render={(on) => (
        <div className="flex-1">
          <p className="text-sm font-semibold text-stone-700">{on ? "🤫 내가 준비하고 있어요" : "🤫 몰래 찜하기"}</p>
          <p className="mt-0.5 text-xs text-stone-400">{partnerName}에게는 안 보이고 알림도 안 가요.</p>
        </div>
      )}
      label={(on) => (on ? "찜 풀기" : "내가 준비할게")}
    />
  );
}

function Toggle({
  initial,
  run,
  render,
  label,
}: {
  initial: boolean;
  run: (want: boolean) => Promise<{ gone?: boolean }>;
  render: (on: boolean) => React.ReactNode;
  label: (on: boolean) => string;
}) {
  const [over, setOver] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const on = over ?? initial;
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-brand-50/60 px-4 py-3">
      <div className="flex items-center gap-3">
        {render(on)}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            const want = !on;
            setOver(want);
            setError(null);
            start(async () => {
              try {
                const res = await run(want);
                if (res?.gone) setError("그사이 이 위시가 지워졌어요.");
              } catch {
                setOver(!want);
                setError("저장하지 못했어요. 다시 시도해 주세요.");
              }
            });
          }}
          className={cx(
            "whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition active:scale-[0.97] disabled:opacity-60",
            on ? "bg-stone-100 text-stone-500" : "bg-brand-500 text-onbrand",
          )}
        >
          {label(on)}
        </button>
      </div>
      {error && <p className="px-1 text-sm text-danger-600">{error}</p>}
    </div>
  );
}
