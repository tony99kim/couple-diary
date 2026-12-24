"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { sendMoodPing } from "@/app/actions";
import { REACTS, careWords, parseNeeds } from "@/lib/mood";
import { josa } from "@/lib/josa";
import { cx } from "@/components/ui";

type Props = {
  partnerName: string;
  need: string | null; // 상대가 지금 필요하다고 한 것들 "comfort,call" (만료되면 null)
  cared: boolean; // 내가 이번 마음에 챙겨줬는지
  sentReacts: Record<string, number>; // 오늘 내가 보낸 반응 종류별 횟수
  myPokes: number; // 오늘 내가 콕 찌른 횟수
  theirPokes: number; // 오늘 상대가 콕 찌른 횟수
};

export function MoodActions({ partnerName, need, cared, sentReacts, myPokes, theirPokes }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [isCared, setCared] = useOptimistic(cared);
  const [sent, setSent] = useState(sentReacts);
  const [reactBump, setReactBump] = useState<{ key: string; n: number }>({ key: "", n: 0 });
  const [pokes, setPokes] = useState(myPokes);
  // 화면이 새로 불러와지면(다른 기기에서 보냈거나 날이 바뀌었을 때) 서버 숫자로 맞춰요
  const [seen, setSeen] = useState({ sentReacts, myPokes });
  if (seen.sentReacts !== sentReacts || seen.myPokes !== myPokes) {
    setSeen({ sentReacts, myPokes });
    setSent(sentReacts);
    setPokes(myPokes);
  }
  const [bump, setBump] = useState(0);
  const [error, setError] = useState("");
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
      <h2 className="px-1 text-[15px] font-bold text-stone-800">{partnerName}에게 마음 전하기</h2>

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

      <div className="grid grid-cols-4 gap-2">
        {REACTS.map((r) => {
          const n = sent[r.key] ?? 0;
          const on = n > 0;
          return (
            <button
              key={r.key}
              type="button"
              aria-label={on ? `${r.label} 보내기 (오늘 ${n}번 보냄)` : `${r.label} 보내기`}
              onClick={() => {
                setSent((s) => ({ ...s, [r.key]: (s[r.key] ?? 0) + 1 }));
                setReactBump((b) => ({ key: r.key, n: b.n + 1 }));
                run(async () => {
                  const res = await sendMoodPing("react", r.key);
                  if (res.count) setSent((s) => ({ ...s, [r.key]: res.count! }));
                });
              }}
              className={cx(
                "relative flex flex-col items-center gap-1 rounded-2xl py-2.5 transition active:scale-95",
                on ? "bg-brand-50 ring-2 ring-brand-300" : "bg-stone-50 ring-1 ring-stone-200",
              )}
            >
              {on && (
                <span className="absolute right-1 top-1 min-w-5 rounded-full bg-brand-500 px-1.5 text-[10px] font-bold leading-5 text-onbrand">
                  {n}
                </span>
              )}
              <span
                key={reactBump.key === r.key ? reactBump.n : 0}
                className={cx("text-2xl leading-none", reactBump.key === r.key && reactBump.n > 0 && "animate-[poke_0.4s_ease-out]")}
              >
                {r.emoji}
              </span>
              <span className={cx("whitespace-nowrap text-[11px] font-semibold", on ? "text-brand-600" : "text-stone-500")}>
                {r.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="-mt-1 px-1 text-[11px] font-medium text-stone-500">
        {Object.values(sent).some((x) => x > 0) ? "숫자는 오늘 보낸 횟수예요. 몇 번이든 또 보낼 수 있어요" : "콕처럼 몇 번이든 보낼 수 있어요"}
      </p>

      <button
        type="button"
        onClick={() => {
          setPokes((p) => p + 1);
          setBump((b) => b + 1);
          run(async () => {
            const res = await sendMoodPing("poke");
            if (res.count) setPokes(res.count);
          });
        }}
        className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-brand-100 to-brand-50 px-4 py-3 transition active:scale-[0.98]"
      >
        <span className="flex items-center gap-2 whitespace-nowrap font-bold text-brand-600">
          <span key={bump} className={cx("text-2xl leading-none", bump > 0 && "animate-[poke_0.4s_ease-out]")}>
            🥺
          </span>
          보고 싶어 콕
        </span>
        <span className="flex flex-col items-end text-[11px] font-semibold leading-4 text-stone-500">
          <span className="whitespace-nowrap">오늘 내가 {pokes}번</span>
          <span className="whitespace-nowrap">
            {josa(partnerName, "은/는")} {theirPokes}번
          </span>
        </span>
      </button>

      {error && <p className="px-1 text-xs font-semibold text-danger-600">{error}</p>}
    </section>
  );
}
