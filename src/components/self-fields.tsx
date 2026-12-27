"use client";

import { useState, type Ref } from "react";
import { FolderHeart, Palette, Smile } from "lucide-react";
import { cx, inputClass } from "@/components/ui";
import { MAX } from "@/lib/limits";
import { PAPERS, PAPER_KEYS, SELF_EMOJIS, isPaper, oneEmoji, type SelfPage } from "@/lib/notes";

type Tool = "emoji" | "color" | "topic";
type Props = {
  page: SelfPage;
  onChange: (patch: Partial<SelfPage>) => void;
  /** 이미 쓰고 있는 묶음 이름 */
  topics: string[];
  box?: Ref<HTMLTextAreaElement>;
};

/** 나에 대해 적는 종이: 제목과 글은 바로 적고, 그림·색·묶음은 필요할 때만 펼쳐요. */
export function SelfFields({ page, onChange, topics, box }: Props) {
  const [tool, setTool] = useState<Tool | null>(null);
  const tools = [
    { key: "emoji", label: page.emoji ?? "그림", Icon: Smile, on: !!page.emoji },
    { key: "color", label: page.color ? PAPERS[page.color].label : "종이 색", Icon: Palette, on: !!page.color },
    { key: "topic", label: page.topic || "묶음", Icon: FolderHeart, on: !!page.topic },
  ] as const;
  const chip = (on: boolean) => cx("rounded-full px-3 py-2 text-[13px] font-semibold transition", on ? "bg-ink text-onink" : "bg-brand-50/70 text-stone-500");
  return (
    <>
      <div className={cx("flex shrink-0 flex-col rounded-3xl px-4 py-3 ring-1 ring-brand-100 focus-within:ring-2 focus-within:ring-brand-300", page.color ? PAPERS[page.color].bg : "bg-white")}>
        <input
          value={page.title ?? ""}
          onChange={(e) => onChange({ title: e.target.value })}
          maxLength={MAX.selfTitle}
          aria-label="제목"
          placeholder="제목 (없어도 돼요)"
          className="w-full bg-transparent py-1 !font-bold text-stone-900 outline-none placeholder:font-normal placeholder:text-stone-400"
        />
        <textarea
          ref={box}
          value={page.content}
          onChange={(e) => onChange({ content: e.target.value })}
          rows={4}
          maxLength={MAX.selfNote}
          aria-label="글"
          placeholder="한 줄도, 긴 이야기도 좋아요"
          className="field-sizing-content max-h-[36dvh] min-h-24 w-full resize-none bg-transparent leading-6 text-stone-800 outline-none placeholder:text-stone-400"
        />
      </div>
      <div className="flex shrink-0 gap-1.5">
        {tools.map(({ key, label, Icon, on }) => (
          <button
            key={key}
            type="button"
            aria-expanded={tool === key}
            onClick={() => setTool(tool === key ? null : key)}
            className={cx(
              "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-[13px] font-semibold",
              tool === key ? "bg-brand-100 text-brand-600" : on ? "bg-brand-50 text-brand-600" : "bg-stone-100 text-stone-600",
            )}
          >
            <Icon className="size-4 shrink-0" /> <span className="truncate">{label}</span>
          </button>
        ))}
      </div>
      {tool === "emoji" && (
        <div className="flex shrink-0 flex-col gap-2">
          <div className="grid grid-cols-8 gap-1">
            <button type="button" aria-label="그림 없음" aria-pressed={!page.emoji} onClick={() => onChange({ emoji: null })} className={cx("rounded-xl py-1.5 text-xs font-semibold text-stone-500", !page.emoji && "bg-brand-100")}>
              없음
            </button>
            {SELF_EMOJIS.map((e) => (
              <button key={e} type="button" aria-label={e} aria-pressed={page.emoji === e} onClick={() => onChange({ emoji: e })} className={cx("rounded-xl py-1 text-xl", page.emoji === e && "bg-brand-100")}>
                {e}
              </button>
            ))}
          </div>
          <input
            value=""
            onChange={(e) => {
              const v = oneEmoji(e.target.value);
              if (v) onChange({ emoji: v });
            }}
            maxLength={16}
            aria-label="다른 이모지"
            placeholder="키보드에서 다른 이모지를 넣어도 돼요"
            className={cx(inputClass, "!py-2.5")}
          />
        </div>
      )}
      {tool === "color" && (
        <div className="flex shrink-0 justify-between gap-1">
          {([null, ...PAPER_KEYS] as const).map((c) => (
            <button key={c ?? "white"} type="button" aria-pressed={page.color === c} onClick={() => onChange({ color: isPaper(c) ? c : null })} className="flex flex-1 flex-col items-center gap-1 text-xs font-semibold text-stone-500">
              <span className={cx("size-10 rounded-full", c ? PAPERS[c].bg : "bg-white", page.color === c ? "ring-2 ring-brand-500" : "ring-1 ring-stone-200")} />
              {c ? PAPERS[c].label : "흰색"}
            </button>
          ))}
        </div>
      )}
      {tool === "topic" && (
        <div className="flex shrink-0 flex-col gap-2">
          <input
            value={page.topic ?? ""}
            onChange={(e) => onChange({ topic: e.target.value })}
            maxLength={MAX.selfTopic}
            aria-label="묶음 이름"
            placeholder="원하는 이름으로 묶어요 (예: 음식, 속마음)"
            className={cx(inputClass, "!py-2.5")}
          />
          {topics.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {topics.map((t) => (
                <button key={t} type="button" aria-pressed={page.topic === t} onClick={() => onChange({ topic: page.topic === t ? null : t })} className={chip(page.topic === t)}>
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
