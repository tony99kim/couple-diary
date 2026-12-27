"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { ackSelfNote } from "@/app/actions";
import { SelfLinks, SelfPaper } from "@/components/self-paper";
import { Button, Card, cx } from "@/components/ui";
import { josa } from "@/lib/josa";
import { formatDate } from "@/lib/time";
import { PAPERS, type SelfNote } from "@/lib/notes";

const PREVIEW = 3;

/** 상대가 나에게 알려준 것. 아직 답하지 않은 글은 접지 않고 늘 보여 줘요. */
export function NoteReceived({ notes, partnerName }: { notes: SelfNote[]; partnerName: string }) {
  const [open, setOpen] = useState(false);
  if (notes.length === 0)
    return (
      <Card className="!py-4">
        <p className="break-keep text-center text-sm leading-6 text-stone-500">아직 없어요. {josa(partnerName, "이/가")} 알려주면 여기에 보여요.</p>
      </Card>
    );
  const fresh = notes.filter((n) => !n.seen_at);
  const list = [...fresh, ...notes.filter((n) => n.seen_at)];
  const shown = open ? list : list.slice(0, Math.max(PREVIEW, fresh.length));
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {shown.map((n) => (
          <Item key={n.id} note={n} />
        ))}
      </ul>
      {list.length > shown.length && (
        <button type="button" onClick={() => setOpen(true)} className="w-full py-3 text-center text-sm font-semibold text-stone-400">
          {list.length - shown.length}개 더 보기
        </button>
      )}
    </div>
  );
}

function Item({ note: n }: { note: SelfNote }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const long = n.content.length > 160 || n.content.split("\n").length > 6;
  const shared = n.shared_at ?? n.created_at;
  const edited = Date.parse(n.updated_at) > Date.parse(shared);
  const ack = () => {
    setError(null);
    start(async () => {
      const res = await ackSelfNote(n.id, n.updated_at).catch(() => ({ ok: false, reason: "failed" }));
      if (!res.ok) setError(res.reason === "stale" ? "그 사이 글이 바뀌었어요. 바뀐 글을 보고 다시 눌러 주세요." : "남기지 못했어요. 다시 눌러 주세요.");
    });
  };
  return (
    <li className={cx("flex flex-col gap-2 rounded-[28px] p-4 shadow-soft ring-1 ring-brand-100/60", n.color ? PAPERS[n.color].bg : "bg-white/90")}>
      <div>
        <SelfPaper page={n} clamp={long && !full} />
        {long && (
          <button type="button" onClick={() => setFull(!full)} className="-mx-2 px-2 py-1.5 text-[13px] font-semibold text-stone-500">
            {full ? "접기" : "이어서 읽기"}
          </button>
        )}
        <SelfLinks content={n.content} />
      </div>
      <div className="flex min-h-9 items-center justify-between gap-2">
        <span className="text-xs text-stone-500">{n.seen_at ? formatDate(shared) : <b className="text-brand-500">{edited ? "글이 바뀌었어요" : "새로 알려줬어요"}</b>}</span>
        {n.seen_at ? (
          <span className="flex items-center gap-1 text-xs font-semibold text-stone-500">
            <Check className="size-3.5" /> 알겠다고 했어요
          </span>
        ) : (
          <Button size="sm" disabled={pending} onClick={ack}>
            알겠어 💗
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs font-semibold text-danger-600">
          {error}
        </p>
      )}
    </li>
  );
}
