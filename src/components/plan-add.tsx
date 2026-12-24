"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addPlan } from "@/app/actions";
import type { DraftRow } from "@/components/plan-composer";
import { PlanDatePicker, type PlanDates } from "@/components/plan-calendar";
import { PlanDays } from "@/components/plan-days";
import { PlanGuide } from "@/components/plan-guide";
import { PlanTextarea } from "@/components/plan-textarea";
import type { PickWish } from "@/components/plan-wishes";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { PLAN_MAX, cleanItems, daysLabel, guessDate, insertItem, isDate, optionLabel, parsePlan, planToText, reparsePlan, voteItem, type PlanItem, type PlanPerson } from "@/lib/plan";

const TOO_LONG = `글이 너무 길어요. 일정은 ${PLAN_MAX.items}개까지 담을 수 있어요.`;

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

type Mode = "rows" | "text";
type Draft = { title?: string; startOn?: string; days?: number; text?: string; items?: unknown };

const TABS: { mode: Mode; label: string }[] = [
  { mode: "rows", label: "한 줄씩" },
  { mode: "text", label: "글로" },
];

type AddProps = {
  userId: string;
  people: PlanPerson[];
  wish: { id: string; title: string; trip: boolean } | null;
  wishes: PickWish[];
  today: string;
  /** 달력에서 날짜를 눌러 들어왔을 때 그 날 */
  on: string;
  /** 이미 잡아 둔 일정. 날짜를 고를 때 겹치는지 보여 줘요. */
  plans: PlanDates[];
};

export function PlanAdd({ userId, people: given, wish, wishes, today, on, plans }: AddProps) {
  const router = useRouter();
  // 화면이 새로 그려져도 적던 글을 다시 불러오지 않게, 처음 받은 이름을 계속 써요
  const [people] = useState(given);
  const draftKey = `plan-draft:${userId}`;
  const [id, setId] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState(wish?.title ?? "");
  const [startOn, setStartOn] = useState(on);
  const [days, setDays] = useState(wish?.trip ? 2 : 1);
  const [mode, setMode] = useState<Mode>("rows");
  const [items, setItems] = useState<PlanItem[]>([]);
  const [text, setText] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // 한 줄 칸에 적고 아직 엔터를 안 누른 것. 만들거나 "글로"로 바꿀 때 빠뜨리지 않게 같이 담아요.
  const typing = useRef(new Map<string, DraftRow>());
  const onDraft = useCallback((key: string, row: DraftRow) => void typing.current.set(key, row), []);
  const [round, setRound] = useState(0);

  const fromWish = !!wish;
  // 쓰다가 나가도 적던 건 이 기기에 남아 있어요. 지난번에 고른 적는 방식도 기억해요.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- 기기에만 있는 값이라 화면이 뜬 뒤에 읽어요 */
    try {
      const kept = localStorage.getItem(draftKey);
      let d: Draft = {};
      if (kept?.startsWith("{")) d = JSON.parse(kept);
      else if (kept?.trim()) d = { text: kept };
      const list = cleanItems(d.items);
      const raw = typeof d.text === "string" ? d.text : "";
      setItems(list.length > 0 ? list : parsePlan(raw, { dates: true, people }).items);
      setText(raw || planToText(list, Math.max(1, ...list.map((i) => i.day)), people));
      if (!fromWish && typeof d.title === "string") setTitle(d.title);
      if (on) setStartOn(on);
      else if (isDate(d.startOn)) setStartOn(d.startOn);
      if (Number.isInteger(d.days) && d.days! >= 1 && d.days! <= PLAN_MAX.days) setDays((now) => (fromWish ? Math.max(now, d.days!) : d.days!));
      if (localStorage.getItem("plan-mode") === "text") setMode("text");
    } catch {}
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [draftKey, fromWish, people, on]);

  const slow = useDeferredValue(text);
  const parsed = useMemo(() => (mode === "text" ? parsePlan(slow, { dates: true, people }) : { first: null, items, days: Math.max(1, ...items.map((i) => i.day)), over: false }), [mode, slow, items, people]);
  // 글에 적힌 첫날 날짜. 직접 고른 날짜가 있으면 그걸 써요.
  const date = startOn || guessDate(parsed.first);
  const total = Math.max(days, parsed.days);
  const options = [...new Set(parsed.items.flatMap((i) => i.option ?? []))].sort();

  useEffect(() => {
    if (!ready) return;
    try {
      const empty = mode === "text" ? !text.trim() : items.length === 0;
      if (empty) localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey, JSON.stringify({ title, startOn, days, items, ...(mode === "text" && { text }) } satisfies Draft));
    } catch {}
  }, [ready, draftKey, title, startOn, days, items, text, mode]);

  /** 지금 적은 것 전부. 글이 너무 길면 null */
  const collect = (): PlanItem[] | null => {
    if (mode === "text") {
      const res = reparsePlan(text, items, { dates: true, people });
      return res.over ? null : res.items;
    }
    const all = [...typing.current.values()].flatMap((row) => row.items.map((item) => ({ item, near: row.near }))).reduce((list, d) => insertItem(list, d.item, d.near), items);
    return all.length > PLAN_MAX.items ? null : all;
  };

  const choose = (next: Mode) => {
    if (next === mode) return;
    const all = collect();
    if (!all) return setError(TOO_LONG);
    setError(null);
    setItems(all);
    setStartOn(date);
    setDays(Math.max(total, ...all.map((i) => i.day)));
    if (next === "text") setText(planToText(all, Math.max(total, ...all.map((i) => i.day)), people));
    typing.current.clear();
    setMode(next);
    try {
      localStorage.setItem("plan-mode", next);
    } catch {}
  };

  /** 일정표 가이드로 받은 답은 "글로" 칸에 넣어서 보고 고치게 해요. 적던 글은 그대로 두고 그 아래에 붙여요. */
  const addAnswer = (answer: string) => {
    choose("text");
    setText((now) => (now.trim() ? `${now.trimEnd()}\n\n${answer}` : answer));
  };

  const save = () => {
    const all = collect();
    if (!all) return setError(TOO_LONG);
    setError(null);
    // 만들기에 실패해도 적던 한 줄이 두 번 들어가지 않게, 목록에 넣고 칸을 비워요
    if (mode === "rows" && all !== items) {
      typing.current.clear();
      setItems(all);
      setRound((n) => n + 1);
    }
    start(async () => {
      const res = await addPlan({ id, title, startOn: startOn || guessDate(parsePlan(mode === "text" ? text : "", { dates: true, people }).first), days: total, items: all, wishId: wish?.id }).catch(() => null);
      if (!res?.ok || !res.id) return setError("만들지 못했어요. 적은 건 그대로 있으니 다시 눌러 주세요.");
      try {
        localStorage.removeItem(draftKey);
      } catch {}
      // 이 화면은 숨은 채로 남아 있다가 다시 열릴 수 있어서, 다음 일정은 빈칸과 새 번호로 시작하게 비워 둬요
      start(() => {
        router.replace(`/wish/plan/${res.id}`);
        typing.current.clear();
        setId(crypto.randomUUID());
        setTitle("");
        setStartOn(on);
        setDays(1);
        setItems([]);
        setText("");
        setRound((n) => n + 1);
      });
    });
  };

  return (
    <Card className="flex flex-col gap-2">
      <label className="px-1 text-sm font-semibold text-stone-600" htmlFor="plan-title">
        이름
      </label>
      <input id="plan-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={PLAN_MAX.title} placeholder="예: 명동 데이트" className={inputClass} />
      <p className="mt-2 px-1 text-sm font-semibold text-stone-600">
        날짜 <span className="font-normal text-stone-500">(나중에 정해도 돼요)</span>
      </p>
      <PlanDatePicker
        today={today}
        value={date}
        days={total}
        min={parsed.days}
        plans={plans}
        onChange={(day, n) => {
          setStartOn(day);
          setDays(n);
        }}
        onClear={startOn ? () => setStartOn("") : undefined}
      />
      <p className="mt-2 px-1 text-sm font-semibold text-stone-600">기간</p>
      <DaysPicker value={total} min={parsed.days} onChange={setDays} />
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="px-1 text-sm font-semibold text-stone-600">일정</p>
        <div className="flex gap-1 rounded-full bg-brand-50 p-1">
          {TABS.map((t) => (
            <button
              key={t.mode}
              type="button"
              aria-pressed={t.mode === mode}
              onClick={() => choose(t.mode)}
              className={cx("whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition", t.mode === mode ? "bg-white text-brand-600 shadow-soft" : "text-stone-500")}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <PlanGuide people={people} days={total} startOn={date || null} onPaste={addAnswer} className="self-start" />
      {mode === "text" ? (
        <>
          <p className="px-1 text-xs leading-5 text-stone-500">
            적어 둔 글을 그대로 붙여넣거나 한 줄에 하나씩 적어요. 시간은 없어도 돼요.
            {total > 1 && " 날마다 “1일차”, “2일차”를 먼저 적으면 나눠져요. “12월 24일”처럼 날짜만 적어도 돼요."}
          </p>
          <PlanTextarea id="plan-text" people={people} value={text} onChange={setText} placeholder={exampleFor(total)} className="min-h-52" />
        </>
      ) : (
        <div className="flex flex-col pt-2">
          <PlanDays
            key={`${ready}-${round}`}
            items={items}
            days={total}
            startOn={date || null}
            wishes={wishes}
            people={people}
            me={userId}
            onPick={(item, place) => setItems(items.map((i) => (i.id === item.id ? voteItem(i, userId, place) : i)))}
            commit={async (next, more) => {
              setItems(next);
              if (more) setDays(Math.max(total, more));
              return true;
            }}
            save={async (_, next) => {
              setItems(next);
              return { ok: true };
            }}
            onDraft={onDraft}
            onDate={(first) => setStartOn((now) => now || guessDate(first))}
          />
        </div>
      )}
      {parsed.over && <p className="px-1 text-sm font-semibold text-danger-600">{TOO_LONG}</p>}
      {error && (
        <p role="alert" className="px-1 text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="px-1 text-xs text-stone-500">
          {parsed.items.length > 0 && `일정 ${parsed.items.length}개`}
          {options.length > 0 && ` · ${options.map((o) => optionLabel(o, people)).join("/")}`}
        </p>
        <Button disabled={pending || !title.trim() || parsed.over} onClick={save}>
          {pending ? "만드는 중…" : "일정표로 만들기"}
        </Button>
      </div>
    </Card>
  );
}
