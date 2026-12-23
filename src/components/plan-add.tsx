"use client";

import { useDeferredValue, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addPlan } from "@/app/actions";
import { PlanTextarea } from "@/components/plan-textarea";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { PLAN_MAX, daysLabel, parsePlan } from "@/lib/plan";

const FIRST_DAY = `10:00 ~ 12:30 KTX 타고 이동
12:30 ~ 13:30 점심 (가게1 / 가게2)
15:00 숙소 체크인
18:00 저녁`;
const MIDDLE_DAY = `10:00 ~ 12:00 바다 구경
12:30 점심
A안 15:00 시장
B안 15:00 숙소에서 쉬기`;
const LAST_DAY = `11:00 숙소 체크아웃
12:00 ~ 13:00 점심
카페
17:00 집으로`;

/** 고른 기간에 맞는 예시. 여행이면 첫날, 가운데 날, 마지막 날을 "1일차", "2일차"로 나눠 보여 줘요. */
function exampleFor(days: number): string {
  if (days <= 1)
    return `예)
12:00 ~ 13:00 점심 (가게1 / 가게2)
13:30 ~ 16:00 영화 (팝콘)
카페

A안 18:00 산책
B안 18:00 야경 보기`;
  return ["예)", ...Array.from({ length: days }, (_, i) => `${i + 1}일차\n${i === 0 ? FIRST_DAY : i === days - 1 ? LAST_DAY : i === 1 ? MIDDLE_DAY : "가고 싶은 곳"}\n`)].join("\n").trimEnd();
}

/** 며칠 일정인지 고르는 칩. min일보다 짧게는 못 골라요 (그 뒤 날에 일정이 있을 때). */
export function DaysPicker({ value, min = 1, onChange }: { value: number; min?: number; onChange: (days: number) => void }) {
  const choices = [1, 2, 3, 4];
  if (value >= 4) choices.push(Math.min(value + 1, PLAN_MAX.days));
  if (value > 4) choices.push(value);
  return (
    <div className="flex flex-wrap gap-1.5">
      {[...new Set(choices)].sort((a, b) => a - b).map((d) => (
        <button
          key={d}
          type="button"
          disabled={d < min}
          aria-pressed={d === value}
          onClick={() => onChange(d)}
          className={cx(
            "whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition disabled:opacity-40",
            d === value ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-500",
          )}
        >
          {daysLabel(d)}
        </button>
      ))}
    </div>
  );
}

export function PlanAdd({ userId, wish }: { userId: string; wish: { id: string; title: string; trip: boolean } | null }) {
  const router = useRouter();
  const draftKey = `plan-draft:${userId}`;
  const [id] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState(wish?.title ?? "");
  const [startOn, setStartOn] = useState("");
  const [days, setDays] = useState(wish?.trip ? 2 : 1);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // 쓰다가 나가도 적던 글은 이 기기에 남아 있어요
  useEffect(() => {
    try {
      const kept = localStorage.getItem(draftKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 기기에만 있는 값이라 화면이 뜬 뒤에 읽어요
      if (kept?.trim()) setText(kept);
    } catch {}
  }, [draftKey]);
  const write = (v: string) => {
    setText(v);
    try {
      if (v.trim()) localStorage.setItem(draftKey, v);
      else localStorage.removeItem(draftKey);
    } catch {}
  };

  const slow = useDeferredValue(text);
  const parsed = useMemo(() => parsePlan(slow), [slow]);
  const total = Math.max(days, parsed.days);
  const options = [...new Set(parsed.items.flatMap((i) => i.option ?? []))].sort();

  const save = () => {
    setError(null);
    start(async () => {
      const res = await addPlan({ id, title, startOn, days: total, text, wishId: wish?.id }).catch(() => null);
      if (!res?.ok || !res.id) return setError("만들지 못했어요. 적은 건 그대로 있으니 다시 눌러 주세요.");
      try {
        localStorage.removeItem(draftKey);
      } catch {}
      router.replace(`/wish/plan/${res.id}`);
    });
  };

  return (
    <Card className="flex flex-col gap-2">
      <label className="px-1 text-sm font-semibold text-stone-600" htmlFor="plan-title">
        이름
      </label>
      <input id="plan-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={PLAN_MAX.title} placeholder="예: 명동 데이트" className={inputClass} />
      <label className="mt-2 px-1 text-sm font-semibold text-stone-600" htmlFor="plan-date">
        날짜 <span className="font-normal text-stone-500">(나중에 정해도 돼요)</span>
      </label>
      <input id="plan-date" type="date" value={startOn} onChange={(e) => setStartOn(e.target.value)} className={cx(inputClass, "min-h-12")} />
      <p className="mt-2 px-1 text-sm font-semibold text-stone-600">기간</p>
      <DaysPicker value={total} min={parsed.days} onChange={setDays} />
      <label className="mt-2 px-1 text-sm font-semibold text-stone-600" htmlFor="plan-text">
        일정
      </label>
      <p className="px-1 text-xs leading-5 text-stone-500">
        적어 둔 글을 그대로 붙여넣거나 한 줄에 하나씩 적어요. 시간은 없어도 돼요.
        {total > 1 && " 날마다 “1일차”, “2일차”를 먼저 적으면 나눠져요."}
      </p>
      <PlanTextarea id="plan-text" value={text} onChange={write} placeholder={exampleFor(total)} className="min-h-52" />
      {parsed.over && <p className="px-1 text-sm font-semibold text-brand-600">글이 너무 길어요. 일정은 {PLAN_MAX.items}개까지 담을 수 있어요.</p>}
      {error && (
        <p role="alert" className="px-1 text-sm font-semibold text-brand-600">
          {error}
        </p>
      )}
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="px-1 text-xs text-stone-500">
          {parsed.items.length > 0 && `일정 ${parsed.items.length}개`}
          {options.length > 0 && ` · ${options.map((o) => `${o}안`).join("/")}`}
        </p>
        <Button disabled={pending || !title.trim() || parsed.over} onClick={save}>
          {pending ? "만드는 중…" : "일정표로 만들기"}
        </Button>
      </div>
    </Card>
  );
}
