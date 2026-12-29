"use client";

import { useCallback, useState } from "react";
import { Pencil } from "lucide-react";
import { saveAnswer } from "@/app/actions";
import { MAX } from "@/lib/limits";
import { useKept } from "@/lib/kept-text";
import { grow } from "@/lib/grow";
import { cx, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

/** 내 답: 답한 뒤엔 문장으로 보이고, "수정"로 다시 수정할 수 있어요. 지난 질문에도 답할 수 있어요. */
export function AnswerBox({
  day,
  content,
  hint,
  submitLabel = "답하고 확인하기",
  tone = "white",
}: {
  day: string;
  content: string | null;
  hint?: React.ReactNode;
  submitLabel?: string;
  tone?: "white" | "stone";
}) {
  const [editing, setEditing] = useState(false);
  // 저장에 실패하면 쓰던 답을 그대로 남겨 둬요
  const [kept, setKept] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const { restore, onInput, drop } = useKept(`answer:${day}`, content ?? "");
  const area = useCallback(
    (el: HTMLTextAreaElement | null) => {
      restore(el);
      grow(el);
    },
    [restore],
  );

  if (content && !editing) {
    return (
      <div className={cx("rounded-2xl px-4 py-3", tone === "white" ? "bg-white/90 ring-1 ring-brand-100" : "bg-stone-50")}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-stone-400">나의 답</p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="-my-3 -mr-2 flex items-center gap-1 rounded-full px-3 py-3 text-[11px] font-semibold text-stone-400 active:bg-stone-100"
          >
            <Pencil className="size-3" /> 수정
          </button>
        </div>
        <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-6 text-stone-800">{content}</p>
      </div>
    );
  }

  return (
    <form
      action={async (fd) => {
        try {
          await saveAnswer(fd);
          drop();
          setKept(null);
          setError(false);
          setEditing(false);
        } catch {
          setKept(String(fd.get("content") ?? ""));
          setError(true);
        }
      }}
      className="flex flex-col gap-2"
    >
      {hint}
      <input type="hidden" name="date" value={day} />
      <textarea
        ref={area}
        onInput={(e) => {
          onInput(e);
          grow(e.currentTarget);
        }}
        name="content"
        required
        maxLength={MAX.answer}
        rows={2}
        defaultValue={kept ?? content ?? ""}
        autoFocus={editing}
        placeholder="내 답을 적어 주세요"
        className={cx(inputClass, "field-sizing-content min-h-20 resize-none leading-6")}
      />
      {error && <p role="alert" className="px-1 text-xs font-semibold text-danger-600">저장하지 못했어요. 쓰던 답은 그대로 있어요. 잠시 뒤 다시 눌러 주세요.</p>}
      <div className="flex justify-end gap-2">
        {editing && (
          <button
            type="button"
            onClick={() => {
              drop();
              setKept(null);
              setError(false);
              setEditing(false);
            }}
            className="rounded-full px-4 text-sm font-semibold text-stone-400"
          >
            취소
          </button>
        )}
        <SubmitButton pendingText="보내는 중…">{editing ? "저장" : submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
