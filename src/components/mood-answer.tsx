"use client";

import { useState, useTransition } from "react";
import { answerMood } from "@/app/actions";
import { ASK_MOODS, MOODS, NEEDS } from "@/lib/mood";
import { MAX } from "@/lib/limits";
import { josa } from "@/lib/josa";
import { SleepChip } from "@/components/mood-pickers";
import { Button, cx, inputClass } from "@/components/ui";

const EXTRAS = NEEDS.filter((n) => n.key === "listen" || n.key === "slow");

/** 상대가 "오늘 어때?"를 물어봤을 때만 나오는 답하는 칸 */
export function MoodAnswer({ partnerName }: { partnerName: string }) {
  const [emoji, setEmoji] = useState("");
  const [all, setAll] = useState(false);
  const [say, setSay] = useState("");
  const [extras, setExtras] = useState<string[]>([]);
  const [sleep, setSleep] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const moods = all ? MOODS : MOODS.filter(([e]) => ASK_MOODS.includes(e));
  const tile = "flex flex-col items-center gap-1 rounded-2xl py-2.5 transition active:scale-95";

  const send = () =>
    start(async () => {
      setFailed(false);
      await answerMood({ emoji, text: say, need: [...extras, ...(sleep ? [`sleep${sleep}`] : [])].join(",") }).catch(() => setFailed(true));
    });

  return (
    <section className="mb-3 flex flex-col gap-3 rounded-[28px] bg-white/90 p-4 shadow-soft ring-2 ring-brand-300">
      <h3 className="px-1 text-[15px] font-bold text-stone-800">{josa(partnerName, "이/가")} 물어봤어요. 오늘 어때?</h3>
      <div className="grid grid-cols-4 gap-2">
        {moods.map(([e, label]) => (
          <button
            key={e}
            type="button"
            aria-pressed={emoji === e}
            onClick={() => setEmoji(e)}
            className={cx(tile, emoji === e ? "bg-brand-50 ring-2 ring-brand-300" : "bg-stone-50 ring-1 ring-stone-200")}
          >
            <span className="text-2xl leading-none">{e}</span>
            <span className={cx("whitespace-nowrap text-[11px] font-semibold", emoji === e ? "text-brand-600" : "text-stone-500")}>{label}</span>
          </button>
        ))}
        {!all && (
          <button type="button" onClick={() => setAll(true)} className={cx(tile, "bg-stone-50 ring-1 ring-stone-200")}>
            <span className="text-2xl leading-none text-stone-400">⋯</span>
            <span className="whitespace-nowrap text-[11px] font-semibold text-stone-500">더 보기</span>
          </button>
        )}
      </div>
      <input
        aria-label="한마디"
        value={say}
        onChange={(e) => setSay(e.target.value)}
        maxLength={MAX.mood}
        placeholder="한마디 (안 적어도 돼요)"
        className={inputClass}
      />
      <div className="flex flex-wrap gap-2">
        {EXTRAS.map((n) => {
          const on = extras.includes(n.key);
          return (
            <button
              key={n.key}
              type="button"
              aria-pressed={on}
              onClick={() => setExtras((v) => (on ? v.filter((k) => k !== n.key) : [...v, n.key]))}
              className={cx(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-95",
                on ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-600 ring-1 ring-brand-100",
              )}
            >
              <span>{n.emoji}</span>
              {n.label}
            </button>
          );
        })}
        <SleepChip value={sleep} onChange={setSleep} />
      </div>
      <Button disabled={!emoji || pending} onClick={send}>
        {pending ? "답하는 중…" : emoji ? "답하기" : "기분을 골라 주세요"}
      </Button>
      {failed && (
        <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
          답하지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
    </section>
  );
}
