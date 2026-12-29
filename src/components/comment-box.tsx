"use client";

import { useCallback, useRef, useState, type ComponentProps } from "react";
import { Send } from "lucide-react";
import { addComment, deleteComment, updateComment } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { useKept } from "@/lib/kept-text";
import { cx, inputClass } from "@/components/ui";

const fit = (el: HTMLTextAreaElement) => {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
};

/** 글이 길어지면 같이 커지는 입력칸. 엔터는 줄바꿈이에요 (보내기는 버튼으로). */
function GrowArea({ className, writing, ...props }: ComponentProps<"textarea"> & { writing: ReturnType<typeof useKept> }) {
  const { restore } = writing;
  const ref = useCallback(
    (el: HTMLTextAreaElement | null) => {
      restore(el);
      if (el) fit(el);
    },
    [restore],
  );
  return (
    <textarea
      rows={1}
      enterKeyHint="enter"
      ref={ref}
      onInput={(e) => {
        fit(e.currentTarget);
        writing.onInput(e);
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

const FAIL = "보내지 못했어요. 쓰던 글은 그대로 있어요. 잠시 뒤 다시 눌러 주세요.";

/** 새 댓글 쓰기 */
export function CommentForm({ diaryId }: { diaryId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  // 보내기에 실패하면 쓰던 글을 다시 채워 둬요 (폼이 비워져도 이 값으로 돌아와요)
  const [kept, setKept] = useState("");
  const [error, setError] = useState(false);
  const writing = useKept(`comment:${diaryId}`);
  return (
    <form
      ref={ref}
      action={async (fd) => {
        try {
          await addComment(fd);
          writing.drop();
          setKept("");
          setError(false);
          const area = ref.current?.querySelector("textarea");
          if (area) area.style.height = "auto";
        } catch {
          setKept(String(fd.get("content") ?? ""));
          setError(true);
        }
      }}
      className="flex flex-col gap-1.5"
    >
      <div className="flex items-end gap-2">
        <input type="hidden" name="diary_id" value={diaryId} />
        <GrowArea writing={writing} name="content" required maxLength={2000} defaultValue={kept} placeholder="따뜻한 한마디" />
        <SubmitButton aria-label="댓글 등록" className="size-12 !px-0">
          <Send className="size-5" />
        </SubmitButton>
      </div>
      {error && <p role="alert" className="px-1 text-xs font-semibold text-danger-600">{FAIL}</p>}
    </form>
  );
}

/** 내 댓글: 고치기 · 삭제 */
export function MyCommentActions({ id, diaryId, content }: { id: string; diaryId: string; content: string }) {
  const [editing, setEditing] = useState(false);
  const [kept, setKept] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const writing = useKept(`comment-edit:${id}`, content);

  if (editing) {
    return (
      <form
        action={async (fd) => {
          try {
            const res = await updateComment(fd);
            if (res?.gone) {
              setKept(String(fd.get("content") ?? ""));
              setError("이미 지워진 댓글이라 수정할 수 없어요.");
              return;
            }
            writing.drop();
            setKept(null);
            setError(null);
            setEditing(false);
          } catch {
            setKept(String(fd.get("content") ?? ""));
            setError(FAIL);
          }
        }}
        className="mt-1 flex w-full max-w-[85%] flex-col items-end gap-2"
      >
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="diary_id" value={diaryId} />
        <GrowArea writing={writing} name="content" required maxLength={2000} defaultValue={kept ?? content} autoFocus aria-label="댓글 수정" />
        {error && <p role="alert" className="text-xs font-semibold text-danger-600">{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              writing.drop();
              setKept(null);
              setError(null);
              setEditing(false);
            }} className="rounded-full px-3.5 py-2 text-sm font-semibold text-stone-500 active:bg-stone-100">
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
      <button type="button" onClick={() => setEditing(true)} className="rounded-full px-2 py-2 text-xs font-semibold text-stone-500 active:bg-stone-100">
        수정
      </button>
      <SafeForm action={deleteComment} errorText="삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요.">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="diary_id" value={diaryId} />
        <ConfirmDelete look="text" title="이 댓글을 삭제할까요?" desc="지운 댓글은 되돌릴 수 없어요." />
      </SafeForm>
    </div>
  );
}
