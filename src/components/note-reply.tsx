"use client";

import { useOptimistic, useState, useTransition } from "react";
import { answerNote } from "@/app/actions";
import { Links } from "@/components/note-list";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { MAX } from "@/lib/limits";
import { NOTE_ANSWERS, NOTE_KINDS, asksYesNo, pullLinks, type AnswerKey, type ReceivedNote } from "@/lib/notes";

/** 상대가 보여준 노트 하나와 내 답. 누르면 바로 저장돼요. */
export function NoteReply({ note: n }: { note: ReceivedNote }) {
  const [pending, start] = useTransition();
  const [answer, setAnswer] = useOptimistic(n.answer);
  // 고치는 중일 때만 글을 따로 들고 있어요. 저장하면 서버의 글을 그대로 보여 줘요.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { text, links } = pullLinks(n.content);
  const memo = draft ?? n.memo ?? "";
  const yesNo = asksYesNo(n.kind);
  const kind = n.kind && NOTE_KINDS[n.kind];

  const send = (next: AnswerKey | null, say: string, done?: () => void) => {
    setError(null);
    start(async () => {
      setAnswer(next);
      const res = await answerNote(n.id, n.updated_at, next, say).catch(() => ({ ok: false, reason: "failed" as const }));
      if (res.ok) done?.();
      else if (res.reason === "stale") setError("그 사이 글이 바뀌었어요. 바뀐 글을 보고 다시 눌러 주세요.");
      else if (res.reason !== "gone") setError("저장하지 못했어요. 다시 눌러 주세요.");
    });
  };

  return (
    <Card>
      <p className="text-xs font-semibold text-stone-400">{kind ? `${kind.emoji} ${kind.label}` : "📝 노트"}</p>
      {n.label && <p className="mt-1 text-xs font-semibold text-brand-500">{n.label}</p>}
      <p className="mt-1 whitespace-pre-wrap break-words text-base font-semibold leading-6 text-stone-800">{text || "링크"}</p>
      {links.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Links links={links} />
        </div>
      )}
      {yesNo && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["yes", "no"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={answer === k}
              disabled={pending}
              // 덧붙인 말이 있으면 실수로 지워지지 않게, 한 번 더 눌러도 답을 거두지 않아요
              onClick={() => (answer !== k ? send(k, n.memo ?? "") : !memo.trim() && send(null, ""))}
              className={cx("rounded-2xl py-2.5 text-sm font-bold active:scale-[0.97]", answer === k ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-brand-600")}
            >
              {NOTE_ANSWERS[k].emoji} {NOTE_ANSWERS[k].label}
            </button>
          ))}
        </div>
      )}
      {(answer || !yesNo) && (
        <form
          className="mt-2.5 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!pending && draft !== null) send(yesNo ? answer : draft.trim() ? "note" : null, draft, () => setDraft(null));
          }}
        >
          <input value={memo} onChange={(e) => setDraft(e.target.value)} maxLength={MAX.noteMemo} aria-label={yesNo ? "한 줄 덧붙이기" : "한 줄 남기기"} placeholder={yesNo ? "한 줄 덧붙이기 (안 써도 돼요)" : "한 줄 남기기 (안 써도 돼요)"} className={cx(inputClass, "min-w-0 flex-1")} />
          {draft !== null && draft.trim() !== (n.memo ?? "") && (
            <Button size="sm" type="submit" disabled={pending}>
              저장
            </Button>
          )}
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-danger-600">
          {error}
        </p>
      )}
    </Card>
  );
}
