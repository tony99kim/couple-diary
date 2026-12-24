"use client";

import Link from "next/link";
import { useState } from "react";
import { CareHint, careSeen, useCareDays } from "@/components/care-days";
import { MonthCalendar, monthWeeks } from "@/components/month-calendar";
import { Card, LinkButton, cx } from "@/components/ui";
import { PLAN_MAX, dayDate, dayLabel, daysLabel } from "@/lib/plan";

/** 달력에 그릴 일정 (날짜가 정해진 것만) */
export type PlanDates = { id: string; title: string; start_on: string; days: number };

const DAY = 86400000;
const span = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
const lastDay = (p: PlanDates) => dayDate(p.start_on, p.days);
const onDay = (plans: PlanDates[], day: string) => plans.filter((p) => p.start_on <= day && day <= lastDay(p));

type Bar = { key: string; label: string; from: string; to: string; love?: boolean };
/** 한 날에 보여 줄 막대 수. 더 있으면 "+1"로 줄여요. */
const LANES = 2;

const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" });

/** 한 주 안에서 겹치지 않게 막대를 줄마다 나눠 담아요 */
function layout(week: (string | null)[], bars: Bar[]) {
  const days = week.filter((d): d is string => !!d);
  const [first, last] = [days[0], days[days.length - 1]];
  const lanes: string[] = []; // 줄마다 마지막으로 찬 날
  const placed: { bar: Bar; lane: number; col: number; width: number; opens: boolean; closes: boolean }[] = [];
  const hidden: Record<string, number> = {};
  for (const bar of bars.filter((b) => b.from <= last && b.to >= first)) {
    const from = bar.from < first ? first : bar.from;
    const to = bar.to > last ? last : bar.to;
    let lane = lanes.findIndex((end) => end < from);
    if (lane < 0) lane = lanes.length;
    if (lane >= LANES) {
      for (const d of days) if (d >= from && d <= to) hidden[d] = (hidden[d] ?? 0) + 1;
      continue;
    }
    lanes[lane] = to;
    placed.push({ bar, lane, col: week.indexOf(from), width: span(from, to), opens: from === bar.from, closes: to === bar.to });
  }
  return { placed, hidden };
}

/** 일정 화면의 한 달 달력. 날짜를 누르면 그날 일정과 만들기 버튼이 아래에 나와요. */
export function PlanMonth({ today, plans, milestones }: { today: string; plans: PlanDates[]; milestones: { label: string; date: string }[] }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const care = useCareDays();
  const bars: Bar[] = [
    ...milestones.map((m) => ({ key: `m:${m.date}:${m.label}`, label: m.label, from: m.date, to: m.date, love: true })),
    ...plans.map((p) => ({ key: p.id, label: p.title, from: p.start_on, to: lastDay(p) })),
  ].sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to));
  const dayPlans = picked ? onDay(plans, picked) : [];
  const dayLove = milestones.filter((m) => m.date === picked);

  return (
    <Card className="px-3">
      <MonthCalendar
        today={today}
        month={month}
        onMonth={(m) => {
          setMonth(m);
          setPicked(null);
        }}
      >
        {monthWeeks(month).map((week, w) => {
          const { placed, hidden } = layout(week, bars);
          return (
            <div key={w} className="relative border-t border-brand-100/60">
              <div className="grid grid-cols-7">
                {week.map((d, i) =>
                  d ? (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={d === picked}
                      aria-label={[dayLabel(d), d === today && "오늘", care.days.has(d) && "월경 예정", ...bars.filter((b) => b.from <= d && d <= b.to).map((b) => b.label)].filter(Boolean).join(", ")}
                      onClick={() => setPicked(d === picked ? null : d)}
                      className={cx("flex h-[72px] flex-col items-center rounded-xl pt-1 transition active:bg-brand-50", d === picked && "bg-brand-50 ring-1 ring-inset ring-brand-300")}
                    >
                      <span
                        className={cx(
                          "relative flex size-6 items-center justify-center rounded-full text-[13px] font-semibold",
                          d === today ? "bg-ink text-onink" : i === 0 ? "text-brand-500" : "text-stone-700",
                        )}
                      >
                        {Number(d.slice(8))}
                        {care.days.has(d) && <Tulip className="-right-2 -top-0.5" />}
                      </span>
                      {hidden[d] && <span className="mt-auto text-[10px] font-semibold leading-3 text-stone-500">+{hidden[d]}</span>}
                    </button>
                  ) : (
                    <span key={`e${i}`} />
                  ),
                )}
              </div>
              {/* 막대를 눌러도 그 날짜가 눌리게 비켜 있어요 */}
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[30px]">
                {placed.map(({ bar, lane, col, width, opens, closes }) => (
                  <span
                    key={bar.key}
                    style={{ left: `calc(${(col / 7) * 100}% + ${opens ? 2 : 0}px)`, width: `calc(${(width / 7) * 100}% - ${(opens ? 2 : 0) + (closes ? 2 : 0)}px)`, top: lane * 15 }}
                    className={cx(
                      "absolute h-[14px] overflow-hidden whitespace-nowrap px-1 text-left text-[10px] font-semibold leading-[14px]",
                      opens && "rounded-l-[5px]",
                      closes && "rounded-r-[5px]",
                      bar.love ? "bg-amber-100 text-amber-700" : bar.to < today ? "bg-stone-100 text-stone-500" : "bg-brand-100 text-brand-600",
                    )}
                  >
                    {bar.label}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </MonthCalendar>
      {picked ? (
        // 아래 메뉴에 가려지지 않게 보이는 곳까지 올려요
        <div key={picked} ref={reveal} className="mt-3 flex scroll-mb-28 flex-col gap-2 border-t border-brand-100 px-2 pt-4">
          <h3 className="text-[15px] font-bold text-stone-800">{dayLabel(picked)}</h3>
          {dayLove.map((m) => (
            <p key={m.label} className="text-sm font-semibold text-amber-700">
              💕 우리 {m.label}
            </p>
          ))}
          {dayPlans.map((p) => (
            <Link key={p.id} href={`/plan/${p.id}`} className="flex items-center gap-2 rounded-2xl bg-brand-50/60 px-4 py-3 active:bg-brand-100">
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-stone-800">{p.title}</span>
              <span className="shrink-0 text-xs font-semibold text-stone-500">{p.days > 1 ? `${daysLabel(p.days)} 중 ${span(p.start_on, picked)}일차` : daysLabel(p.days)}</span>
            </Link>
          ))}
          {care.days.has(picked) && <CareHint care={care} />}
          {dayPlans.length === 0 && <p className="text-sm text-stone-500">아직 잡은 일정이 없어요.</p>}
          <LinkButton href={`/plan/new?date=${picked}`} variant="soft" className="self-start">
            + 이날 일정 만들기
          </LinkButton>
        </div>
      ) : (
        <p className="mt-3 break-keep text-center text-xs leading-5 text-stone-500">
          날짜를 누르면 그날 일정을 보고 만들 수 있어요.
          {monthWeeks(month).flat().some((d) => d && care.days.has(d)) && <span className="block">🌷 {care.name ?? "내"} 월경 예정 · {careSeen(care)}</span>}
        </p>
      )}
    </Card>
  );
}

/** 월경 예정일 표시. 날짜 오른쪽 위에 작게 */
const Tulip = ({ className }: { className: string }) => (
  <span aria-hidden className={cx("absolute text-[9px] leading-none", className)}>
    🌷
  </span>
);

type PickerProps = {
  today: string;
  /** 첫날. 안 정했으면 빈 글자 */
  value: string;
  days: number;
  /** 이만큼은 일정이 있어서 더 짧게 못 줄여요 */
  min: number;
  plans?: PlanDates[];
  onChange: (startOn: string, days: number) => void;
  onClear?: () => void;
};

/** 달력에서 일정 날짜 고르기. 첫날을 누르고, 여러 날이면 끝나는 날을 한 번 더 눌러요. */
export function PlanDatePicker({ today, value, days, min, plans = [], onChange, onClear }: PickerProps) {
  const [month, setMonth] = useState((value || today).slice(0, 7));
  // 방금 첫날을 골라서, 다음에 누르는 날이 끝나는 날인지
  const [ending, setEnding] = useState(false);
  const care = useCareDays();
  // 글에 적힌 날짜나 적다 만 일정처럼 밖에서 날짜가 바뀌면 그 달로 넘겨요
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value) setMonth(value.slice(0, 7));
  }
  const end = value && dayDate(value, days);
  const overlap = [...care.days].some((d) => !!value && d >= value && d <= end);

  const tap = (d: string) => {
    const n = ending && value && d >= value ? span(value, d) : 0;
    if (n > 0 && n <= PLAN_MAX.days) {
      onChange(value, Math.max(min, n));
      setEnding(false);
    } else {
      onChange(d, days);
      setEnding(true);
    }
  };

  return (
    <div className="rounded-2xl bg-brand-50/40 px-2 py-3 ring-1 ring-brand-100">
      <MonthCalendar today={today} month={month} onMonth={setMonth}>
        <div className="grid grid-cols-7 gap-y-1">
          {monthWeeks(month)
            .flat()
            .map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const inside = !!value && d >= value && d <= end;
              const edge = inside && (d === value || d === end);
              const busy = onDay(plans, d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={inside}
                  aria-label={[dayLabel(d), d === today && "오늘", care.days.has(d) && "월경 예정", busy.length > 0 && `일정 있음: ${busy.map((p) => p.title).join(", ")}`].filter(Boolean).join(", ")}
                  onClick={() => tap(d)}
                  className="relative flex justify-center py-0.5"
                >
                  {inside && days > 1 && <span className={cx("absolute inset-y-0.5 bg-brand-100", d === value ? "left-1/2" : "left-0", d === end ? "right-1/2" : "right-0")} />}
                  <span
                    className={cx(
                      "relative flex size-10 items-center justify-center rounded-full text-sm font-semibold transition",
                      edge ? "bg-brand-500 text-onbrand" : inside ? "text-brand-600" : d < today ? "text-stone-400" : i % 7 === 0 ? "text-brand-500" : "text-stone-700",
                      d === today && !edge && "ring-1 ring-inset ring-stone-400",
                    )}
                  >
                    {Number(d.slice(8))}
                    {care.days.has(d) && <Tulip className="right-0.5 top-0.5" />}
                    {busy.length > 0 && <span className="absolute bottom-1 size-1 rounded-full bg-current" />}
                  </span>
                </button>
              );
            })}
        </div>
      </MonthCalendar>
      <div className="mt-2 flex min-h-9 items-center gap-2 px-2">
        <p aria-live="polite" className="min-w-0 flex-1 break-keep text-sm font-bold text-brand-600">
          {value ? (
            <>
              {dayLabel(value)}
              {days > 1 && ` ~ ${dayLabel(end)}`} <span className="whitespace-nowrap font-semibold text-stone-500">{daysLabel(days)}</span>
            </>
          ) : (
            <span className="font-normal text-stone-500">가는 날을 눌러 주세요</span>
          )}
        </p>
        {onClear && (
          <button
            type="button"
            onClick={() => {
              setEnding(false);
              onClear();
            }}
            className="shrink-0 rounded-full px-2 py-2 text-xs font-semibold text-stone-500 active:bg-brand-100"
          >
            날짜 비우기
          </button>
        )}
      </div>
      {ending && value && <p className="px-2 text-xs leading-5 text-stone-500">여러 날이면 끝나는 날도 눌러 주세요.</p>}
      {onDay(plans, value).length > 0 && value && <p className="px-2 text-xs leading-5 text-stone-500">이날은 ‘{onDay(plans, value)[0].title}’ 일정이 이미 있어요.</p>}
      {overlap && <CareHint care={care} />}
    </div>
  );
}
