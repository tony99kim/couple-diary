"use client";

import { useState, useTransition, type ReactNode } from "react";
import { agreeCycle } from "@/app/cycle-actions";
import { ConsentRows } from "@/components/consent-check";
import { Button } from "@/components/ui";
import { CYCLE_CONSENT } from "@/lib/consent";

/** 컨디션을 적기 전에 한 번: 새로 저장하는 건강 정보라 다시 물어봐요 */
export function BodyConsent({ onAgreed, children }: { onAgreed?: () => void; children?: ReactNode }) {
  const [error, setError] = useState(false);
  const [pending, run] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <p className="break-keep text-sm leading-6 text-stone-600">
        {children ?? "아침·점심·저녁의 몸, 속, 심장과 수면 시간 같은 것을 한 번씩 눌러 적을 수 있어요. 건강 정보라서 처음 한 번만 여쭤봐요. 상대에게는 켜기 전까지 보이지 않아요."}
      </p>
      <ConsentRows text={CYCLE_CONSENT} />
      {error && (
        <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
          저장하지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      <Button
        type="button"
        disabled={pending}
        onClick={() =>
          run(async () => {
            setError(false);
            const r = await agreeCycle().catch(() => ({ ok: false }));
            if (r.ok) onAgreed?.();
            else setError(true);
          })
        }
      >
        {pending ? "저장하는 중…" : "동의하고 적기"}
      </Button>
    </div>
  );
}
