"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { addDotLines, deleteDotLine, updateDotLine } from "@/app/actions";
import { dotText, type DotLine } from "@/lib/dot";
import { DOT_LINES_MAX, MAX } from "@/lib/limits";
import { ConfirmDelete } from "@/components/confirm-delete";
import { NoteSheet } from "@/components/note-sheet";
import { Button, Card, cx, inputClass } from "@/components/ui";

type Who = "me" | "partner" | "both";

/** 누가 말할지 고르는 세 칸 */
function WhoPick({ who, partnerName, onPick }: { who: Who; partnerName: string; onPick: (who: Who) => void }) {
  return (
    <div role="group" aria-label="누가 말할까요" className="grid grid-cols-3 gap-2">
      {([["both", "둘 다"], ["me", "내 캐릭터"], ["partner", `${partnerName} 캐릭터`]] as const).map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={who === key}
          onClick={() => onPick(key)}
          className={cx(
            "truncate rounded-2xl px-2 py-2.5 text-xs transition active:scale-[0.97]",
            who === key ? "bg-brand-50 font-bold text-brand-600 ring-2 ring-brand-300" : "font-medium text-stone-500 ring-1 ring-brand-100",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** 유행어 하나를 수정하는 창 */
function EditLine({ line, me, partnerName, onClose }: { line: DotLine; me: string; partnerName: string | null; onClose: () => void }) {
  const before: Who = !line.says ? "both" : line.says === me ? "me" : "partner";
  const [text, setText] = useState(line.text);
  const [who, setWho] = useState<Who>(before);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const clean = text.replace(/\s+/g, " ").trim();
  const changed = clean !== line.text || who !== before;

  return (
    <NoteSheet title="유행어 수정" closeOnBackdrop={!changed} onClose={() => !pending && onClose()}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!clean || !changed || pending) return;
          if (!dotText(clean)) return setError("링크는 넣을 수 없어요.");
          setError("");
          start(async () => {
            const res = await updateDotLine(line.id, { text: clean !== line.text ? clean : undefined, who: who !== before ? who : undefined }).catch(() => null);
            if (!res) setError("수정하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
            else if (res.same) setError("같은 유행어가 이미 있어요.");
            else if (res.gone) setError("그 사이 지워졌거나 상대 캐릭터의 말이 됐어요. 창을 닫고 확인해 주세요.");
            else onClose();
          });
        }}
      >
        <input aria-label="유행어" value={text} onChange={(e) => { setText(e.target.value); setError(""); }} maxLength={MAX.dotLine} className={inputClass} />
        {partnerName && <WhoPick who={who} partnerName={partnerName} onPick={(w) => { setWho(w); setError(""); }} />}
        {partnerName && who === "partner" && before !== "partner" && (
          <p className="break-keep px-1 text-xs text-stone-500">저장하면 {partnerName}만 수정하고 지울 수 있어요.</p>
        )}
        {error && (
          <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
            {error}
          </p>
        )}
        <Button className="w-full" disabled={!clean || !changed || pending}>
          {pending ? "저장하는 중…" : "저장"}
        </Button>
      </form>
    </NoteSheet>
  );
}

/** 우리 유행어: 넣어 두면 홈의 캐릭터가 말풍선으로 말해요. partnerName은 상대도 캐릭터가 있을 때만 */
export function DotLines({ lines, me, partnerId, partnerName }: { lines: DotLine[]; me: string; partnerId?: string; partnerName: string | null }) {
  const [text, setText] = useState("");
  const [who, setWho] = useState<Who>("both");
  const [editing, setEditing] = useState<DotLine | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const whoLabel = (l: DotLine) => (!l.says ? "둘 다" : l.says === me ? "나" : (partnerName ?? "상대방"));

  const run = (fn: () => Promise<unknown>, message: string) =>
    start(async () => {
      setError("");
      await fn().catch(() => setError(message));
    });

  return (
    <Card>
      <p className="mb-1 text-sm font-semibold text-stone-600">
        우리 유행어 {lines.length > 0 && <span className="text-brand-500">{lines.length}</span>}
      </p>
      <p className="mb-3 break-keep text-xs text-stone-400">넣어 두면 홈에서 캐릭터가 말해요. {partnerName && `${partnerName}에게도 보여요. ‘둘\u00a0다’와 내 캐릭터가 하는 말만 수정하고 지울 수 있어요.`}</p>
      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (!t || pending) return;
          if (!dotText(t)) return setError("링크는 넣을 수 없어요.");
          run(async () => {
            if ((await addDotLines([t], partnerName ? who : "me")).full) return setError(`${DOT_LINES_MAX}개까지 넣을 수 있어요. 안 쓰는 유행어를 먼저 지워 주세요.`);
            setText("");
          }, "더하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
        }}
      >
        {partnerName && <WhoPick who={who} partnerName={partnerName} onPick={setWho} />}
        <div className="flex items-center gap-2">
          <input aria-label="유행어" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX.dotLine} placeholder="우리끼리 자주 하는 말" className={inputClass} />
          <Button size="sm" className="shrink-0" disabled={!text.trim() || pending}>
            더하기
          </Button>
        </div>
      </form>
      {error && (
        <p role="alert" className="mt-2 px-1 text-xs font-semibold text-danger-600">
          {error}
        </p>
      )}
      {lines.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5">
          {lines.map((l) => {
            // 상대 캐릭터만 하는 말은 상대만 바꿔요
            const theirs = !!partnerId && l.says === partnerId;
            return (
              <li key={l.id} className={cx("flex items-center gap-1 rounded-2xl bg-brand-50/60 py-1.5 pl-4", theirs ? "pr-4" : "pr-1.5")}>
                <span className="min-w-0 flex-1 py-1.5 text-[15px] font-semibold text-stone-800 [overflow-wrap:anywhere]">{l.text}</span>
                {partnerName && <span className="shrink-0 px-1 text-xs text-stone-500">{whoLabel(l)}</span>}
                {!theirs && (
                  <>
                    <button
                      type="button"
                      aria-label={`${l.text} 수정`}
                      disabled={pending}
                      onClick={() => setEditing(l)}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-stone-500 transition active:scale-[0.97] active:bg-brand-100 disabled:opacity-50"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <ConfirmDelete
                      look="icon"
                      label={`${l.text} 삭제`}
                      title="이 유행어를 삭제할까요?"
                      desc={`‘${l.text}’ 말을 캐릭터가 더는 하지 않고, 두 사람 목록에서 모두 사라져요.`}
                      disabled={pending}
                      onConfirm={() => run(() => deleteDotLine(l.id), "삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요.")}
                    />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editing && <EditLine line={editing} me={me} partnerName={partnerName} onClose={() => setEditing(null)} />}
    </Card>
  );
}
