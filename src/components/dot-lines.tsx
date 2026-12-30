"use client";

import { useState, useTransition } from "react";
import { addDotLines, deleteDotLine } from "@/app/actions";
import { dotText, type DotLine } from "@/lib/dot";
import { DOT_LINES_MAX, MAX } from "@/lib/limits";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Button, Card, cx, inputClass } from "@/components/ui";

type Who = "me" | "partner" | "both";

/** 우리 유행어: 넣어 두면 홈의 캐릭터가 말풍선으로 말해요. partnerName은 상대도 캐릭터가 있을 때만 */
export function DotLines({ lines, me, partnerName }: { lines: DotLine[]; me: string; partnerName: string | null }) {
  const [text, setText] = useState("");
  const [who, setWho] = useState<Who>("both");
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
      <p className="mb-3 break-keep text-xs text-stone-400">넣어 두면 홈에서 캐릭터가 말해요. {partnerName && `${partnerName}에게도 보이고, 둘 다 더하고 지울 수 있어요.`}</p>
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
        {partnerName && (
          <div role="group" aria-label="누가 말할까요" className="grid grid-cols-3 gap-2">
            {([["both", "둘 다"], ["me", "내 캐릭터"], ["partner", `${partnerName} 캐릭터`]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={who === key}
                onClick={() => setWho(key)}
                className={cx(
                  "truncate rounded-2xl px-2 py-2.5 text-xs transition active:scale-[0.97]",
                  who === key ? "bg-brand-50 font-bold text-brand-600 ring-2 ring-brand-300" : "font-medium text-stone-500 ring-1 ring-brand-100",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}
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
          {lines.map((l) => (
            <li key={l.id} className="flex items-center gap-2 rounded-2xl bg-brand-50/60 py-1.5 pl-4 pr-1.5">
              <span className="min-w-0 flex-1 text-[15px] font-semibold text-stone-800 [overflow-wrap:anywhere]">{l.text}</span>
              {partnerName && <span className="shrink-0 text-xs text-stone-500">{whoLabel(l)}</span>}
              <ConfirmDelete
                look="icon"
                label={`${l.text} 삭제`}
                title="이 유행어를 삭제할까요?"
                desc={`‘${l.text}’ 말을 캐릭터가 더는 하지 않고, 두 사람 목록에서 모두 사라져요.`}
                disabled={pending}
                onConfirm={() => run(() => deleteDotLine(l.id), "삭제하지 못했어요. 잠시 뒤 다시 눌러 주세요.")}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
