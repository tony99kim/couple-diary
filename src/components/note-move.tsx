"use client";

import { useState } from "react";
import { ArrowLeft, Bell } from "lucide-react";
import { moveNoteToWish } from "@/app/actions";
import { Button, cx, inputClass } from "@/components/ui";
import { WISH_KINDS, parseShared } from "@/lib/wish";
import { pullLinks, type PartnerNote } from "@/lib/notes";

const TITLE_MAX = 100;
const MEMO_MAX = 500;

/** 노트 글을 위시의 이름·링크·메모로 나눠요. 빠지는 글이 없게 나머지는 모두 메모로 가요. */
function toWish(content: string) {
  const { text, links } = pullLinks(content);
  const lines = text.split(/\r?\n/);
  const named = parseShared(content).title;
  const at = lines.findIndex((l) => l.trim() && l.trim().length <= TITLE_MAX && l.includes(named));
  const title = named && at >= 0 ? named : "";
  // 이름으로 쓴 줄은 "[네이버 지도]" 같은 앞머리만 남아서 메모에서 빼요
  const rest = title ? lines.filter((_, i) => i !== at) : lines;
  return { title, url: links[0] ?? "", memo: [...rest, ...links.slice(1)].join("\n").trim() };
}

type Props = {
  note: PartnerNote;
  partnerName: string;
  pending: boolean;
  run: (work: () => Promise<{ ok: boolean; reason?: string }>) => void;
  onBack: () => void;
};

/** 노트를 위시로 옮기기 전에 상대에게 보일 내용을 확인하고 다듬는 화면 */
export function MoveToWish({ note, partnerName, pending, run, onBack }: Props) {
  const [first] = useState(() => toWish(note.content));
  const [kind, setKind] = useState<"place" | "food">("place");
  const [trip, setTrip] = useState(false);
  const [title, setTitle] = useState(first.title);
  const [url, setUrl] = useState(first.url);
  const [memo, setMemo] = useState(first.memo);
  const over = memo.trim().length - MEMO_MAX;
  const chip = (on: boolean) => cx("flex-1 whitespace-nowrap rounded-2xl py-2.5 text-sm font-semibold transition", on ? "bg-ink text-onink" : "bg-brand-50/70 text-stone-500");

  return (
    <>
      <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-3.5 py-3 text-[13px] font-semibold leading-5 text-amber-600">
        <Bell className="mt-0.5 size-4 shrink-0" />
        <span>옮기면 {partnerName}에게 아래 내용이 보이고 알림도 가요. 노트에서는 없어져요.</span>
      </p>
      <div className="flex gap-2">
        {(["place", "food"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>
            {WISH_KINDS[k].emoji} {WISH_KINDS[k].label}
          </button>
        ))}
      </div>
      {kind === "place" && (
        <div className="flex gap-2">
          <button type="button" aria-pressed={!trip} onClick={() => setTrip(false)} className={chip(!trip)}>
            데이트
          </button>
          <button type="button" aria-pressed={trip} onClick={() => setTrip(true)} className={chip(trip)}>
            여행
          </button>
        </div>
      )}
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={TITLE_MAX}
        aria-label="위시 이름"
        placeholder={WISH_KINDS[kind].placeholder}
        className={inputClass}
      />
      <input value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} inputMode="url" aria-label="위시 링크" placeholder="링크 (선택)" className={inputClass} />
      <textarea
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
        rows={2}
        aria-label="위시 메모"
        placeholder="메모 (선택)"
        className={cx(inputClass, "field-sizing-content max-h-[30dvh] shrink-0 resize-none leading-6")}
      />
      {over > 0 && (
        <p role="alert" className="text-xs font-semibold text-danger-600">
          위시 메모는 {MEMO_MAX}자까지예요. {over}자를 줄여 주세요.
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" disabled={pending} onClick={onBack}>
          <ArrowLeft className="size-4" /> 돌아가기
        </Button>
        <Button size="sm" disabled={pending || !title.trim() || over > 0} onClick={() => run(() => moveNoteToWish(note.id, note.updated_at, { kind, title, url, memo, trip }))}>
          {pending ? "옮기는 중…" : "위시로 옮기기"}
        </Button>
      </div>
    </>
  );
}
