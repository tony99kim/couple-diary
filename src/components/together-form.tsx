"use client";

import { useActionState, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { saveTogetherSince, type SaveState } from "@/app/actions";
import { Button, cx, inputClass } from "@/components/ui";

/** 설정: 사귄 날 입력. 저장하면 결과를 바로 보여줘요. */
export function TogetherForm({ since, today }: { since: string; today: string }) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveTogetherSince, null);
  // 날짜를 바꾸거나 5초가 지나면 저장 메시지를 감춰요
  const [hiddenAt, setHiddenAt] = useState(0);
  const shown = state && state.at !== hiddenAt ? state : null;

  useEffect(() => {
    if (!state?.ok) return;
    const t = setTimeout(() => setHiddenAt(state.at), 5000);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <form action={action}>
      <div className="flex items-center gap-2">
        <input type="date" name="together_since" defaultValue={since} max={today} min="1950-01-01" className={inputClass} onChange={() => state && setHiddenAt(state.at)} />
        <Button disabled={pending} aria-busy={pending}>
          {pending ? "저장 중…" : shown?.ok ? <><Check className="size-4" strokeWidth={3} /> 저장됨</> : "저장"}
        </Button>
      </div>
      <p
        role="status"
        className={cx(
          "mt-2 px-1 text-xs",
          shown ? (shown.ok ? "font-semibold text-brand-500" : "font-semibold text-danger-600") : "text-stone-400",
        )}
      >
        {shown ? shown.msg : "둘 중 한 명만 넣으면 돼요. 사귄 날 당일이 1일이에요."}
      </p>
    </form>
  );
}
