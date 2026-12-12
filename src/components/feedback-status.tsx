"use client";

import { useState } from "react";
import { updateFeedback } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { cx, inputClass } from "@/components/ui";

/** 상태 바꾸기: 고치는 중 / 반영 완료(+한 줄 답장) / 다시 열기 */
export function FeedbackStatus({ id, status }: { id: string; status: "new" | "doing" | "done" }) {
  const [replying, setReplying] = useState(false);

  if (replying) {
    return (
      <form action={updateFeedback} className="mt-3 flex flex-col gap-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="status" value="done" />
        <input name="reply" maxLength={500} autoFocus placeholder="이렇게 고쳤어! (선택)" className={inputClass} />
        <div className="flex gap-2">
          <button type="button" onClick={() => setReplying(false)} className="flex-1 rounded-full py-2.5 text-sm font-semibold text-stone-500 active:bg-stone-100">
            취소
          </button>
          <SubmitButton className="flex-1" pendingText="저장 중…">
            ✅ 반영 완료
          </SubmitButton>
        </div>
      </form>
    );
  }

  const pill = "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95";
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {status === "new" && (
        <form action={updateFeedback}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="doing" />
          <button className={cx(pill, "bg-amber-50 text-amber-600")}>🔧 고치는 중</button>
        </form>
      )}
      {status !== "done" ? (
        <button type="button" onClick={() => setReplying(true)} className={cx(pill, "bg-brand-500 text-onbrand")}>
          ✅ 반영 완료
        </button>
      ) : (
        <form action={updateFeedback}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="new" />
          <button className={cx(pill, "bg-stone-100 text-stone-500")}>다시 열기</button>
        </form>
      )}
    </div>
  );
}
