"use client";

import { useCallback, useState } from "react";
import { Pencil } from "lucide-react";
import { savePrayer } from "@/app/actions";
import { MAX } from "@/lib/limits";
import { useKept } from "@/lib/kept-text";
import { grow } from "@/lib/grow";
import { cx, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

/** 오늘의 기도: 보내고 나면 보낸 문장으로 보여 주고, "수정"을 눌러야 다시 입력칸이 나와요. */
export function PrayerBox({ day, content, placeholder }: { day: string; content: string | null; placeholder: string }) {
  const [editing, setEditing] = useState(false);
  // 보내기에 실패하면 쓰던 글을 그대로 남겨 둬요
  const [kept, setKept] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const { restore, onInput, drop } = useKept(`prayer:${day}`, content ?? "");
  const area = useCallback(
    (el: HTMLTextAreaElement | null) => {
      restore(el);
      grow(el);
    },
    [restore],
  );

  if (content && !editing) {
    return (
      <div className="flex items-start gap-2 rounded-2xl bg-stone-50 px-4 py-3">
        <p className="min-w-0 flex-1 whitespace-pre-wrap text-[15px] leading-6 text-stone-800">{content}</p>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="-my-2 -mr-1 flex shrink-0 items-center gap-1 rounded-full px-3 py-3 text-xs font-semibold text-stone-400 active:bg-stone-100"
        >
          <Pencil className="size-3" /> 수정
        </button>
      </div>
    );
  }

  return (
    <form
      action={async (fd) => {
        try {
          await savePrayer(fd);
          drop();
          setKept(null);
          setError(false);
          setEditing(false);
        } catch {
          setKept(String(fd.get("content") ?? ""));
          setError(true);
        }
      }}
      className="flex flex-col gap-1.5"
    >
      {/* 고칠 때만: 어느 날의 기도인지 */}
      {content && <input type="hidden" name="date" value={day} />}
      <div className="flex items-end gap-2">
        {/* 쓰는 동안 글 전체가 보이게 칸이 같이 길어져요. 엔터는 줄바꿈이에요. */}
        <textarea
          ref={area}
          onInput={(e) => {
            onInput(e);
            grow(e.currentTarget);
          }}
          onKeyDown={(e) => {
            // PC에서는 Ctrl/⌘ + Enter 로 바로 보낼 수 있어요
            if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          rows={1}
          name="content"
          aria-label="오늘의 기도"
          defaultValue={kept ?? content ?? ""}
          placeholder={placeholder}
          maxLength={MAX.prayer}
          className={cx(inputClass, "field-sizing-content min-w-0 resize-none leading-6")}
          required
          autoFocus={editing}
        />
        <SubmitButton size="md" className="px-4" pendingText="보내는 중">
          {content ? "저장" : "보내기"}
        </SubmitButton>
      </div>
      {error && <p role="alert" className="px-1 text-xs font-semibold text-danger-600">보내지 못했어요. 쓰던 글은 그대로 있어요. 잠시 뒤 다시 눌러 주세요.</p>}
    </form>
  );
}
