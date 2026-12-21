"use client";

import { useRef, useState, type ComponentProps } from "react";
import { Send } from "lucide-react";
import { addComment, deleteComment, updateComment } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SubmitButton } from "@/components/submit-button";
import { cx, inputClass } from "@/components/ui";

/** 글이 길어지면 같이 커지는 입력칸. 엔터는 줄바꿈이에요 (보내기는 버튼으로). */
function GrowArea({ className, onInput, ...props }: ComponentProps<"textarea">) {
  const fit = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  };
  return (
    <textarea
      rows={1}
      enterKeyHint="enter"
      ref={(el) => {
        if (el) fit(el);
      }}
      onInput={(e) => {
        fit(e.currentTarget);
        onInput?.(e);
      }}
      onKeyDown={(e) => {
        // PC에서는 Ctrl/⌘ + Enter 로 바로 보낼 수 있어요.
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }
      }}
      className={cx(inputClass, "resize-none leading-6", className)}
      {...props}
    />
  );
}

/** 새 댓글 쓰기 */
export function CommentForm({ diaryId }: { diaryId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={async (fd) => {
        await addComment(fd);
        const area = ref.current?.querySelector("textarea");
        if (area) area.style.height = "auto";
      }}
      className="flex items-end gap-2"
    >
      <input type="hidden" name="diary_id" value={diaryId} />
      <GrowArea name="content" required maxLength={2000} placeholder="따뜻한 한마디" />
      <SubmitButton aria-label="댓글 등록" className="size-12 px-0">
        <Send className="size-5" />
      </SubmitButton>
    </form>
  );
}

/** 내 댓글: 고치기 · 삭제 */
export function MyCommentActions({ id, diaryId, content }: { id: string; diaryId: string; content: string }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <form
        action={async (fd) => {
          await updateComment(fd);
          setEditing(false);
        }}
        className="mt-1 flex w-full max-w-[85%] flex-col items-end gap-2"
      >
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="diary_id" value={diaryId} />
        <GrowArea name="content" required maxLength={2000} defaultValue={content} autoFocus aria-label="댓글 고치기" />
        <div className="flex gap-2">
          <button type="button" onClick={() => setEditing(false)} className="rounded-full px-3.5 py-2 text-sm font-semibold text-stone-500 active:bg-stone-100">
            취소
          </button>
          <SubmitButton size="sm" pendingText="저장 중…">
            저장
          </SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => setEditing(true)} className="px-2 pt-1 text-[11px] text-stone-300">
        수정
      </button>
      <form action={deleteComment}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="diary_id" value={diaryId} />
        <ConfirmDelete className="px-2 pt-1 text-[11px] text-stone-300" />
      </form>
    </div>
  );
}
