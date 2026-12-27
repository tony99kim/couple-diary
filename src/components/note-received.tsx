"use client";

import { useState, useTransition } from "react";
import { ackSelfNote } from "@/app/actions";
import { Links, Mark, pillClass } from "@/components/note-list";
import { Button, cx } from "@/components/ui";
import { pullLinks, type NoteForm, type SelfNote } from "@/lib/notes";
import { formatDate } from "@/lib/time";

/** 상대가 알려준 것 한 줄. 내가 적은 노트와 같은 목록에 나란히 보여요. */
export function NoteReceived({ note: n, form }: { note: SelfNote; form: NoteForm }) {
  const [full, setFull] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { text, links } = pullLinks(n.content);
  const fresh = !n.seen_at;
  const dot = fresh && <span role="img" aria-label="새로 알려줬어요" className="size-1.5 shrink-0 rounded-full bg-brand-500" />;

  if (form === "pill")
    return (
      <li className="flex max-w-full flex-wrap items-center gap-1">
        <button type="button" aria-expanded={full} onClick={() => setFull(!full)} className={pillClass("open")}>
          <Mark mark="open" />
          <span className={cx("min-w-0 break-words", !full && "line-clamp-3")}>
            {n.label && <span className="font-bold">{n.label} </span>}
            {text || (links.length > 0 ? "링크" : "")}
          </span>
          {dot}
        </button>
        <Links links={links} />
      </li>
    );

  const heart = n.kind === "heart";
  const ack = () => {
    setError(null);
    start(async () => {
      const res = await ackSelfNote(n.id, n.updated_at).catch(() => ({ ok: false, reason: "failed" }));
      if (!res.ok) setError(res.reason === "stale" ? "그 사이 글이 바뀌었어요. 바뀐 글을 보고 다시 눌러 주세요." : "남기지 못했어요. 다시 눌러 주세요.");
    });
  };
  return (
    <li className="flex items-start gap-2 py-3">
      <span className="flex h-6 w-4 shrink-0 items-center justify-center">
        <Mark mark="open" />
      </span>
      <div className="min-w-0 flex-1">
        <button type="button" aria-expanded={full} onClick={() => setFull(!full)} className="block w-full text-left">
          {n.label && <span className="mb-0.5 block text-xs font-semibold text-brand-500">{n.label}</span>}
          <span className={cx("whitespace-pre-wrap break-words text-[15px] leading-6 text-stone-800", !full && "line-clamp-6")}>{text || (links.length > 0 ? "링크" : "")}</span>
          {form === "date" && <span className="mt-0.5 block text-xs text-stone-400">{formatDate(n.created_at)}</span>}
        </button>
        {links.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Links links={links} />
          </div>
        )}
        {heart && !fresh && <p className="mt-1 text-xs font-semibold text-stone-400">✓ 알겠다고 했어요</p>}
        {error && (
          <p role="alert" className="mt-1 text-xs font-semibold text-danger-600">
            {error}
          </p>
        )}
      </div>
      {heart && fresh ? (
        <Button size="sm" variant="soft" disabled={pending} onClick={ack}>
          알겠어 💗
        </Button>
      ) : (
        <span className="flex h-6 items-center">{dot}</span>
      )}
    </li>
  );
}
