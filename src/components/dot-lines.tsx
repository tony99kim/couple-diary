"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { addDotLines, deleteDotLine, updateDotLine } from "@/app/actions";
import { dotText, type DotLine } from "@/lib/dot";
import { DOT_LINES_MAX, MAX } from "@/lib/limits";
import { ConfirmDelete } from "@/components/confirm-delete";
import { NoteSheet } from "@/components/note-sheet";
import { ScrollRow } from "@/components/scroll-row";
import { Button, Card, cx, inputClass } from "@/components/ui";

type Who = "me" | "partner" | "both";
const whoOf = (l: DotLine, me: string): Who => (!l.says ? "both" : l.says === me ? "me" : "partner");
const SAME = "같은 유행어가 이미 있어요.";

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

/** 유행어를 더하거나(line 없음) 수정하는 창 */
function LineSheet({ line, lines, me, first, partnerName, onClose, onSaved }: { line?: DotLine; lines: DotLine[]; me: string; first: Who; partnerName: string | null; onClose: () => void; onSaved: (who: Who) => void }) {
  const [text, setText] = useState(line?.text ?? "");
  const [who, setWho] = useState<Who>(first);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const clean = text.replace(/\s+/g, " ").trim();
  const changed = line ? clean !== line.text || who !== first : !!clean;

  /** 못 했으면 까닭을 돌려줘요 */
  const save = async (): Promise<string | undefined> => {
    if (!line) {
      if (lines.some((l) => l.text === clean && (!l.says || who === "both" || whoOf(l, me) === who))) return SAME;
      const res = await addDotLines([clean], who).catch(() => null);
      if (!res) return "더하지 못했어요. 잠시 뒤 다시 눌러 주세요.";
      return res.full ? `${DOT_LINES_MAX}개까지 넣을 수 있어요. 안 쓰는 유행어를 먼저 지워 주세요.` : undefined;
    }
    const res = await updateDotLine(line.id, { text: clean !== line.text ? clean : undefined, who: who !== first ? who : undefined }).catch(() => null);
    if (!res) return "수정하지 못했어요. 잠시 뒤 다시 눌러 주세요.";
    if (res.same) return SAME;
    if (res.gone) return "그 사이 지워졌거나 상대 캐릭터의 말이 됐어요. 창을 닫고 확인해 주세요.";
  };

  return (
    <NoteSheet title={line ? "유행어 수정" : "유행어 더하기"} closeOnBackdrop={!changed} onClose={() => !pending && onClose()}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!clean || !changed || pending) return;
          if (!dotText(clean)) return setError("링크는 넣을 수 없어요.");
          setError("");
          start(async () => {
            const why = await save();
            if (why) return setError(why);
            onSaved(who);
            onClose();
          });
        }}
      >
        <input aria-label="유행어" autoFocus={!line} value={text} onChange={(e) => { setText(e.target.value); setError(""); }} maxLength={MAX.dotLine} placeholder="우리끼리 자주 하는 말" className={inputClass} />
        {partnerName && (
          <div className="flex flex-col gap-2">
            <p className="px-1 text-xs font-semibold text-stone-500">누가 말할까요?</p>
            <WhoPick who={who} partnerName={partnerName} onPick={(w) => { setWho(w); setError(""); }} />
          </div>
        )}
        {partnerName && who === "partner" && (
          <p className="break-keep px-1 text-xs text-stone-500">저장하면 {partnerName}만 수정하고 지울 수 있어요.</p>
        )}
        {error && (
          <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
            {error}
          </p>
        )}
        <Button className="w-full" disabled={!clean || !changed || pending}>
          {pending ? "저장하는 중…" : line ? "저장" : "더하기"}
        </Button>
      </form>
    </NoteSheet>
  );
}

/** 우리 유행어: 넣어 두면 홈의 캐릭터가 말풍선으로 말해요. partnerName은 상대도 캐릭터가 있을 때만 */
export function DotLines({ lines, me, partnerId, partnerName }: { lines: DotLine[]; me: string; partnerId?: string; partnerName: string | null }) {
  /** 목록에서 볼 것. 더할 때 누가 말할지는 창에서 따로 골라요 */
  const [view, setView] = useState<Who | "all">("all");
  const [sheet, setSheet] = useState<{ line?: DotLine } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const names: Record<Who, string> = { both: "둘 다", me: "나", partner: partnerName ?? "상대방" };
  const shown = partnerName && view !== "all" ? lines.filter((l) => whoOf(l, me) === view) : lines;

  const run = (fn: () => Promise<unknown>, message: string) =>
    start(async () => {
      setError("");
      await fn().catch(() => setError(message));
    });

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-stone-600">
          우리 유행어 {lines.length > 0 && <span className="text-brand-500">{lines.length}</span>}
        </p>
        <Button type="button" size="sm" variant="soft" onClick={() => setSheet({})}>
          <Plus className="size-4" strokeWidth={2.5} /> 더하기
        </Button>
      </div>
      <p className="mt-1 break-keep text-xs text-stone-400">넣어 두면 홈에서 캐릭터가 말해요. {partnerName && `${partnerName}에게도 보여요. ‘둘\u00a0다’와 내 캐릭터가 하는 말만 수정하고 지울 수 있어요.`}</p>
      {partnerName && lines.length > 0 && (
        <ScrollRow className="mt-3" rowClassName="flex gap-1 rounded-full bg-brand-50 p-1" follow={view}>
          {(["all", "both", "me", "partner"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-current={view === key || undefined}
              onClick={() => setView(key)}
              className={cx(
                "flex-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition active:scale-[0.97]",
                view === key ? "bg-white font-bold text-brand-600 shadow-soft" : "font-medium text-stone-500",
              )}
            >
              {key === "all" ? "전체" : names[key]} {key === "all" ? lines.length : lines.filter((l) => whoOf(l, me) === key).length}
            </button>
          ))}
        </ScrollRow>
      )}
      {error && (
        <p role="alert" className="mt-2 px-1 text-xs font-semibold text-danger-600">
          {error}
        </p>
      )}
      {lines.length > 0 && !shown.length && <p className="py-6 text-center text-sm text-stone-400">{view === "partner" ? `${names.partner} 캐릭터만` : view === "me" ? "내 캐릭터만" : "둘 다"} 하는 말이 아직 없어요</p>}
      {shown.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5">
          {shown.map((l) => {
            // 상대 캐릭터만 하는 말은 상대만 바꿔요
            const theirs = !!partnerId && l.says === partnerId;
            return (
              <li key={l.id} className={cx("flex items-center gap-1 rounded-2xl bg-brand-50/60 py-1.5 pl-4", theirs ? "pr-4" : "pr-1.5")}>
                <span className="min-w-0 flex-1 py-1.5 text-[15px] font-semibold text-stone-800 [overflow-wrap:anywhere]">{l.text}</span>
                {partnerName && view === "all" && <span className="shrink-0 px-1 text-xs text-stone-500">{names[whoOf(l, me)]}</span>}
                {!theirs && (
                  <>
                    <button
                      type="button"
                      aria-label={`${l.text} 수정`}
                      disabled={pending}
                      onClick={() => setSheet({ line: l })}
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
      {sheet && (
        <LineSheet
          line={sheet.line}
          lines={lines}
          me={me}
          first={sheet.line ? whoOf(sheet.line, me) : !partnerName ? "me" : view === "all" ? "both" : view}
          partnerName={partnerName}
          onClose={() => setSheet(null)}
          // 나눠 보던 중이면 방금 저장한 말이 있는 쪽을 보여 줘요
          onSaved={(who) => view !== "all" && setView(who)}
        />
      )}
    </Card>
  );
}
