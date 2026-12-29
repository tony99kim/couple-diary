"use client";

import { useState, useSyncExternalStore } from "react";
import { LEVELS, NONE } from "@/components/body-review";
import { Card, cx } from "@/components/ui";
import { VisitDaySheet } from "@/components/checkup-day";
import { SLOTS, sleepText, slotFilled, slotOf, slotText } from "@/lib/body";
import { addDays, daysBetween, monthDay } from "@/lib/cycle";
import type { VisitSummary } from "@/lib/checkup";

type Day = VisitSummary["days"][number];

// 고른 보기(한 줄, 달력)는 이 기기에 기억해 둬요
const KEY = "visit-look";
const EVENT = "visit-look";
const subscribe = (f: () => void) => {
  window.addEventListener(EVENT, f);
  return () => window.removeEventListener(EVENT, f);
};
const read = () => {
  try {
    return localStorage.getItem(KEY) === "month";
  } catch {
    return false;
  }
};
const setLook = (month: boolean) => {
  try {
    localStorage.setItem(KEY, month ? "month" : "line");
  } catch {}
  window.dispatchEvent(new Event(EVENT));
};

/** 지난 진료부터 오늘까지 한 장 */
export function VisitSummaryView({ summary: s, last, today, agreed }: { summary: VisitSummary; last: string | null; today: string; agreed: boolean }) {
  const [editing, setEditing] = useState(false);
  const month = useSyncExternalStore(subscribe, read, () => false);
  const b = s.before;
  const facts = [
    { label: "많이 힘든 날", value: `${s.hard}일`, sub: b ? `지난번 ${b.hard}일` : `적은 ${s.recorded}일 가운데` },
    ...(s.sleep !== null ? [{ label: "평균 수면 시간", value: sleepText(s.sleep), sub: b?.sleep != null ? `지난번 ${sleepText(b.sleep)}` : "적은 날만 세었어요" }] : []),
    ...(s.overlap !== null ? [{ label: "월경과 겹친 날", value: `${s.overlap}일`, sub: `힘든 ${s.hard}일 가운데` }] : []),
  ];
  return (
    <>
      <Card>
        <h2 className="text-[15px] font-bold text-stone-800">{last ? "지난 진료부터 오늘까지" : "최근 4주"}</h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-semibold text-stone-700">
          <button type="button" onClick={() => setEditing(true)} className="rounded-xl bg-brand-50 px-3 py-2 font-bold text-brand-600">
            {last ? monthDay(last) : "지난 진료 날 적기"}
          </button>
          {last ? `부터 ${daysBetween(last, today) + 1}일` : <span className="text-xs font-normal text-stone-500">적으면 그날부터 모아요</span>}
        </p>
        {s.recorded === 0 ? (
          <p className="mt-4 break-keep rounded-2xl bg-brand-50/60 px-4 py-5 text-center text-sm leading-6 text-stone-600">이 기간에 적은 컨디션이 아직 없어요. 아침·점심·저녁 컨디션을 적으면 여기에 모여요.</p>
        ) : (
          <>
            <dl className="mt-3.5 grid auto-cols-fr grid-flow-col gap-1.5">
              {facts.map((f) => (
                <div key={f.label} className="flex min-w-0 flex-col items-center rounded-2xl bg-brand-50/60 px-1 py-3 text-center">
                  <dt className="text-xs font-semibold text-stone-600">{f.label}</dt>
                  <dd className={cx("my-0.5 break-keep font-extrabold tracking-tight text-stone-900", f.value.length > 5 ? "text-base leading-7" : "text-xl")}>{f.value}</dd>
                  <dd className="break-keep text-[11px] leading-4 text-stone-500">{f.sub}</dd>
                </div>
              ))}
            </dl>
            {b && (
              <p className="mt-2 px-1 text-xs text-stone-500">
                컨디션을 적은 날: 이번 {s.recorded}일, 지난번({monthDay(b.from)}~{monthDay(b.to)}) {b.recorded}일
              </p>
            )}
            <div className="mt-5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-stone-800">언제 힘들었는지</h3>
              <span className="flex rounded-full bg-brand-50 p-0.5">
                {["한 줄", "달력"].map((l, i) => (
                  <button key={l} type="button" aria-pressed={month === !!i} onClick={() => setLook(!!i)} className={cx("rounded-full px-3.5 py-1.5 text-[13px] font-semibold", month === !!i ? "bg-brand-500 text-onbrand" : "text-stone-600")}>
                    {l}
                  </button>
                ))}
              </span>
            </div>
            {month ? <MonthLook days={s.days} /> : <LineLook days={s.days} />}
            <div className="mt-3.5 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-stone-500">
              {[...LEVELS, { cls: NONE, label: "안 적음" }, { cls: month ? "bg-brand-200" : "bg-brand-500", label: "월경" }].map((l) => (
                <span key={l.label} className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className={cx("size-3 rounded", l.cls)} /> {l.label}
                </span>
              ))}
            </div>
            <p className="mt-2.5 break-keep text-xs leading-5 text-stone-500">조금이라도 힘들었던 날: {SLOTS.map((x, i) => `${x.label} ${s.slots[i]}일`).join(", ")}</p>
          </>
        )}
      </Card>
      {s.symptoms.length > 0 && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">자주 겪은 증상</h2>
          <table className="mt-1 w-full text-sm">
            <thead>
              <tr className="text-xs text-stone-500">
                <th>
                  <span className="sr-only">증상</span>
                </th>
                <th scope="col" className="w-20 py-1.5 text-right font-semibold">
                  이번
                </th>
                {b && (
                  <th scope="col" className="w-20 py-1.5 text-right font-semibold">
                    지난번
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {s.symptoms.map((x) => (
                <tr key={x.name}>
                  <th scope="row" className="py-2.5 text-left font-semibold text-stone-800">
                    {x.name}
                  </th>
                  <td className="text-right font-bold text-stone-900">{x.days}일</td>
                  {b && <td className="text-right text-stone-500">{x.before}일</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {editing && <VisitDaySheet from={last ?? undefined} today={today} agreed={agreed} onClose={() => setEditing(false)} />}
    </>
  );
}

const level = (d: Day, i: number) => d.body?.[`${SLOTS[i].key}_body`] ?? null;
const levelClass = (v: number | null) => (v === null ? NONE : LEVELS[v].cls);
/** 한 줄에 들어가는 날 수. 더 길면 줄을 나눠요 */
const ROW = 35;

function LineLook({ days }: { days: Day[] }) {
  const rows = Array.from({ length: Math.ceil(days.length / ROW) }, (_, i) => days.slice(i * ROW, (i + 1) * ROW));
  // 줄이 하나면 칸이 폭을 채우고, 여러 줄이면 모두 같은 폭이에요
  const columns = { gridTemplateColumns: `repeat(${rows.length > 1 ? ROW : Math.max(days.length, 14)}, minmax(0, 1fr))` };
  return (
    <div className="mt-3 flex flex-col gap-4" aria-hidden>
      {rows.map((row, r) => (
        <div key={row[0].day} className="flex flex-col gap-1.5">
          <div className="ml-10 grid gap-0.5" style={columns}>
            {row.map((d) => (
              <span key={d.day} className={cx("h-1.5 rounded-full", d.period && "bg-brand-500")} />
            ))}
          </div>
          {SLOTS.map((s, i) => (
            <div key={s.key} className="flex items-center">
              <span className="w-10 shrink-0 text-[13px] font-semibold text-stone-700">{s.label}</span>
              <span className="grid min-w-0 flex-1 gap-0.5" style={columns}>
                {row.map((d) => (
                  <span key={d.day} className={cx("h-6 rounded-[3px]", levelClass(level(d, i)))} />
                ))}
              </span>
            </div>
          ))}
          <p className="flex justify-between pl-10 text-xs text-stone-500">
            <span>{monthDay(row[0].day)}</span>
            {row.length > 7 && <span>{r === rows.length - 1 ? "오늘" : monthDay(row.at(-1)!.day)}</span>}
          </p>
        </div>
      ))}
    </div>
  );
}

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();

function MonthLook({ days }: { days: Day[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const first = days[0].day;
  const day = days.find((d) => d.day === picked);
  return (
    <div className="mt-3">
      <div aria-hidden className="grid grid-cols-7 gap-1 pb-1.5 text-center text-xs font-semibold text-stone-500">
        {WEEK.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: weekday(first) }, (_, i) => (
          <span key={i} aria-hidden className="pt-1.5 text-center text-[13px] text-stone-400">
            {Number(addDays(first, i - weekday(first)).slice(8))}
          </span>
        ))}
        {days.map((d, i) => {
          const date = Number(d.day.slice(8));
          return (
            <button
              key={d.day}
              type="button"
              aria-pressed={picked === d.day}
              aria-label={[monthDay(d.day), d.period && "월경", ...SLOTS.map((s, j) => level(d, j) !== null && `${s.label} ${LEVELS[level(d, j)!].label}`)].filter(Boolean).join(", ")}
              onClick={() => setPicked(picked === d.day ? null : d.day)}
              className={cx("rounded-xl px-1 pb-1.5 pt-1.5", d.period ? "bg-brand-200" : "bg-stone-50", picked === d.day && "ring-2 ring-stone-800")}
            >
              <span className={cx("block whitespace-nowrap text-[13px] font-semibold tracking-tight", d.period ? "text-brand-700" : "text-stone-800")}>{i === 0 || date === 1 ? `${Number(d.day.slice(5, 7))}/${date}` : date}</span>
              <span className="mt-1 grid grid-cols-3 gap-0.5">
                {SLOTS.map((s, j) => {
                  const v = level(d, j);
                  // 분홍 바탕에서는 괜찮은 칸이 묻히지 않게 하얗게
                  return <span key={s.key} className={cx("h-4 rounded-[3px]", v === 0 && d.period ? "bg-white" : levelClass(v))} />;
                })}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 flex items-center gap-1 text-xs text-stone-500">
        <span className="mr-1">하루 안의 세 칸은</span>
        {SLOTS.map((s) => (
          <span key={s.key} className="rounded bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-600">
            {s.label}
          </span>
        ))}
      </p>
      {day ? (
        <div className="mt-3 rounded-2xl bg-brand-50/60 px-4 py-3.5 text-sm leading-6 text-stone-700">
          <h4 className="font-bold text-stone-800">
            {monthDay(day.day)} ({WEEK[weekday(day.day)]})
          </h4>
          {SLOTS.map((s) => {
            const slot = day.body && slotOf(day.body, s.key);
            return (
              <p key={s.key} className="flex gap-2.5">
                <b className="shrink-0 font-semibold">{s.label}</b>
                <span className="break-keep">{slot && slotFilled(slot) ? slotText(slot) : "안 적었어요"}</span>
              </p>
            );
          })}
          {day.body?.sleep_min != null && (
            <p className="flex gap-2.5">
              <b className="w-[1.65rem] shrink-0 font-semibold">수면</b> {sleepText(day.body.sleep_min)}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2 text-xs text-stone-500">날짜를 누르면 그날 적은 것이 나와요.</p>
      )}
    </div>
  );
}
