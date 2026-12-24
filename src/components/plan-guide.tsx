"use client";

import { useState } from "react";
import { ClipboardPaste, Sparkles } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { NoteSheet } from "@/components/note-sheet";
import { Button, cx } from "@/components/ui";
import type { PlanPerson } from "@/lib/plan";
import { planPrompt } from "@/lib/plan-prompt";

type Props = {
  people: PlanPerson[];
  days: number;
  startOn: string | null;
  /** AI가 준 답을 붙여넣었을 때 */
  onPaste: (text: string) => void;
  className?: string;
};

const STEPS = [
  "아래 글을 복사해서 ChatGPT 같은 AI에 붙여넣어요.",
  "맨 아래 “내 일정”에 하고 싶은 것과 시간을 적어 보내요. 편하게 적어도 돼요.",
  "받은 답을 복사하고, 여기로 돌아와 “받은 답 붙여넣기”를 눌러요.",
];

/** "일정표 가이드" 버튼과 창. AI에게 시킬 글을 복사하고, 받은 답을 바로 붙여넣어요. */
export function PlanGuide({ people, days, startOn, onPaste, className }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prompt = planPrompt(people, { days, startOn });
  const close = () => {
    setOpen(false);
    setError(null);
  };
  const paste = async () => {
    setError(null);
    let text = "";
    try {
      text = (await navigator.clipboard.readText()).replace(/\r\n?/g, "\n").trim();
    } catch {
      return setError("붙여넣기를 허용해 주세요. 창을 닫고 “글로” 칸을 길게 눌러 붙여넣어도 돼요.");
    }
    if (!text) return setError("복사한 글이 없어요. AI가 준 답을 먼저 복사해 주세요.");
    if (text.startsWith(prompt.slice(0, 40))) return setError("아직 가이드 글이 복사돼 있어요. AI가 준 답을 복사한 뒤 눌러 주세요.");
    close();
    onPaste(text);
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cx("inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-2 text-sm font-semibold text-brand-600 active:bg-brand-100", className)}>
        <Sparkles className="size-4" /> 일정표 가이드
      </button>
      {open && (
        // 글로 고치기 창 위에서 열려도, Esc는 이 창만 닫게
        <span className="contents" onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}>
          <NoteSheet title="일정표 가이드" onClose={close}>
            <p className="text-sm leading-6 text-stone-600">하고 싶은 것만 말하면 AI가 일정표 글로 정리해 줘요.</p>
            <ol className="flex flex-col gap-2">
              {STEPS.map((step, n) => (
                <li key={step} className="flex gap-2.5 text-sm leading-6 text-stone-700">
                  <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-600">
                    {n + 1}
                  </span>
                  <span className="min-w-0 break-keep">{step}</span>
                </li>
              ))}
            </ol>
            <pre tabIndex={0} aria-label="AI에 붙여넣을 글" className="max-h-44 min-h-24 shrink overflow-y-auto overscroll-contain whitespace-pre-wrap break-words rounded-2xl bg-stone-100 p-3.5 font-sans text-xs leading-5 text-stone-600">
              {prompt}
            </pre>
            {error && (
              <p role="alert" className="text-sm font-semibold text-danger-600">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <CopyButton text={prompt} label="가이드 복사" className="flex-1 justify-center !px-4 !py-3 !text-sm" />
              <Button size="sm" onClick={paste} className="flex-1 !py-3">
                <ClipboardPaste className="size-4" /> 받은 답 붙여넣기
              </Button>
            </div>
          </NoteSheet>
        </span>
      )}
    </>
  );
}
