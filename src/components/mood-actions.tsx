"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { sendMoodPing } from "@/app/actions";
import { REACTS, careWords, parseNeeds } from "@/lib/mood";
import { josa } from "@/lib/josa";
import { useTaps } from "@/lib/use-taps";
import { cx } from "@/components/ui";

/** 한 줄에 똑같은 모양으로 놓는 버튼들. 콕(poke)만 알림과 기록이 따로예요. */
const BUTTONS = [...REACTS.map(({ key, emoji, label }) => ({ key, emoji, label })), { key: "poke", emoji: "🥺", label: "보고 싶어" }];

type Props = {
  partnerName: string;
  need: string | null; // 상대가 지금 필요하다고 한 것들 "comfort,call" (만료되면 null)
  cared: boolean; // 내가 이번 마음에 챙겨줬는지
  sentReacts: Record<string, number>; // 오늘 내가 보낸 반응 종류별 횟수
  myPokes: number; // 오늘 내가 콕 찌른 횟수
  received: Record<string, number>; // 오늘 상대가 보낸 반응과 콕(poke) 횟수
};

export function MoodActions({ partnerName, need, cared, sentReacts, myPokes, received }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [isCared, setCared] = useOptimistic(cared);
  const [bump, setBump] = useState<{ key: string; n: number }>({ key: "", n: 0 });
  const [error, setError] = useState("");
  const taps = useTaps(
    { ...sentReacts, poke: myPokes },
    async (key, ids) => (await (key === "poke" ? sendMoodPing("poke", undefined, ids) : sendMoodPing("react", key, ids))).count,
    () => setError("아직 다 보내지 못했어요. 다시 누르면 누른 만큼 같이 보내요."),
  );
  const tap = (key: string) => {
    setError("");
    taps.tap(key);
  };
  const got = BUTTONS.filter((b) => received[b.key] > 0);
  const needs = parseNeeds(need);
  const words = careWords(needs);

  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setError("");
      try {
        await fn();
      } catch {
        setError("보내지 못했어요. 잠시 뒤 다시 눌러 주세요.");
      }
    });

  return (
    <section className="flex flex-col gap-3 rounded-[28px] bg-white/90 p-4 shadow-soft ring-1 ring-brand-100/60">
      <h2 className="truncate px-1 text-[15px] font-bold text-stone-800">{partnerName}에게 마음 전하기</h2>

      {needs.length > 0 && (
        <div className="flex items-center gap-3 rounded-2xl bg-brand-50 px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {needs.map((n) => (
              <p key={n.key} className="truncate text-sm font-semibold text-stone-700">
                <span className="mr-1.5">{n.emoji}</span>
                {n.badge}
              </p>
            ))}
          </div>
          <button
            type="button"
            disabled={isCared || pending}
            onClick={() =>
              run(async () => {
                setCared(true);
                const res = await sendMoodPing("care");
                if (res.gone) {
                  setError(`${josa(partnerName, "이/가")} 그사이 마음을 바꿨어요. 지금 마음을 확인해 주세요.`);
                  router.refresh();
                }
              })
            }
            className={cx(
              "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold transition active:scale-95",
              isCared ? "bg-white/70 text-brand-500" : "bg-brand-500 text-onbrand",
            )}
          >
            <Heart className="size-3.5" fill="currentColor" />
            {isCared ? words.done : words.button}
          </button>
        </div>
      )}

      {got.length > 0 && (
        <div className="flex flex-col gap-1.5 rounded-2xl bg-brand-50 px-4 py-2.5">
          <h3 className="truncate text-[11px] font-semibold text-stone-500">{josa(partnerName, "이/가")} 오늘 보낸 마음</h3>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {got.map((b) => (
              <li key={b.key} aria-label={`${b.label} ${received[b.key]}번`} className="flex items-center gap-1 text-sm font-bold text-brand-600">
                <span aria-hidden className="text-lg leading-none">
                  {b.emoji}
                </span>
                <span aria-hidden>{received[b.key]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-5">
        {BUTTONS.map((b) => {
          const n = taps.count(b.key);
          const on = n > 0;
          const bumped = bump.key === b.key;
          return (
            <button
              key={b.key}
              type="button"
              aria-label={on ? `${b.label} 보내기 (오늘 ${n}번 보냄)` : `${b.label} 보내기`}
              onClick={() => {
                tap(b.key);
                setBump((v) => ({ key: b.key, n: v.n + 1 }));
              }}
              className="flex flex-col items-center gap-1.5 py-0.5 transition active:scale-95"
            >
              <span className={cx("relative flex size-12 items-center justify-center rounded-full transition-colors", on ? "bg-brand-100" : "bg-stone-100")}>
                <span key={bumped ? bump.n : 0} className={cx("text-[26px] leading-none", bumped && "animate-[poke_0.4s_ease-out]")}>
                  {b.emoji}
                </span>
                {on && (
                  <span className="absolute -right-1.5 -top-1 min-w-5 rounded-full bg-brand-500 px-1.5 text-center text-[10px] font-bold leading-5 text-onbrand ring-2 ring-white">
                    {n}
                  </span>
                )}
              </span>
              <span className={cx("whitespace-nowrap text-[11px] font-semibold", on ? "text-brand-600" : "text-stone-500")}>{b.label}</span>
            </button>
          );
        })}
      </div>
      {error && <p className="px-1 text-xs font-semibold text-danger-600">{error}</p>}
    </section>
  );
}
