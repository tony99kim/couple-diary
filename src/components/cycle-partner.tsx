"use client";

import Link from "next/link";
import { useState } from "react";
import { CycleCalendar, OvulationNote } from "@/components/cycle-calendar";
import { NoteSheet } from "@/components/note-sheet";
import { Card } from "@/components/ui";
import { PAINS, PHASE_TEXT, symptomName, addDays, headline, monthDay, viewShared, type SharedCycle } from "@/lib/cycle";
import { SLOTS, slotFilled, slotOf, slotText } from "@/lib/body";
import { josa } from "@/lib/josa";

/** 상대 화면: 공개한 것만 보여요 */
export function CyclePartner({ shared, today, name }: { shared: SharedCycle; today: string; name: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const view = viewShared(shared, today);
  const byDay = new Map(shared.logs.map((l) => [l.day, l]));
  const bodyByDay = new Map(shared.days.map((d) => [d.day, d]));
  const recorded = new Set([...byDay.keys(), ...bodyByDay.keys()]);
  const h = headline(view, false);
  const text = shared.dates && view.phase !== "none" ? PHASE_TEXT[view.phase] : null;
  const soon = view.next && view.daysLeft !== null && view.daysLeft > 5 ? view.next : null;

  return (
    <>
      {shared.dates && (
        <Card>
          <p className="text-[13px] font-semibold text-stone-500">
            {name} {h.label}
          </p>
          <p className="text-[34px] font-extrabold leading-tight tracking-tight text-brand-600">{h.big}</p>
          <p className="mt-1 break-keep text-[13px] leading-5 text-stone-500">{h.sub}</p>
        </Card>
      )}
      {recorded.has(today) && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">오늘 {name} 몸 상태</h2>
          <LogText log={byDay.get(today)} body={bodyByDay.get(today)} />
          <Link href="/" className="mt-3 block rounded-full bg-brand-50 py-2.5 text-center text-sm font-semibold text-brand-600">
            마음 보내러 가기
          </Link>
        </Card>
      )}
      <CycleCalendar
        today={today}
        marks={view.marks}
        dots={recorded}
        dotLabel="몸 상태 기록"
        ovulation={shared.ovulation}
        dates={shared.dates}
        onDay={{ open: setOpen, canOpen: (d) => recorded.has(d) }}
      />
      {shared.ovulation && <OvulationNote />}
      {text && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">지금은 {text.title}</h2>
          <p className="mt-1.5 break-keep text-sm leading-6 text-stone-600">
            {text.body} 사람마다 달라서 {name}에게 직접 물어보는 게 가장 정확해요.
          </p>
        </Card>
      )}
      {text && (
        <Card>
          <h2 className="mb-2 text-[15px] font-bold text-stone-800">이렇게 챙겨 줘요</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-6 text-stone-600 marker:text-brand-400">
            {text.care.map((c) => (
              <li key={c} className="break-keep">
                {c}
              </li>
            ))}
            {soon && <li className="break-keep">{monthDay(addDays(soon, -2))}쯤에는 핫팩과 간식 준비하기</li>}
          </ul>
        </Card>
      )}
      <p className="text-center text-xs text-stone-500">{josa(name, "이/가")} 보여 주기로 한 것만 나와요.</p>
      {open && recorded.has(open) && (
        <NoteSheet title={`${monthDay(open)} 몸 상태`} onClose={() => setOpen(null)}>
          <LogText log={byDay.get(open)} body={bodyByDay.get(open)} />
        </NoteSheet>
      )}
    </>
  );
}

function LogText({ log, body }: { log?: SharedCycle["logs"][number]; body?: SharedCycle["days"][number] }) {
  return (
    <div className="mt-1.5 flex flex-col gap-1 break-keep text-sm leading-6 text-stone-700">
      {body &&
        SLOTS.filter((s) => slotFilled(slotOf(body, s.key))).map((s) => (
          <p key={s.key} className="flex gap-2">
            <span className="shrink-0 font-semibold text-stone-800">
              {s.emoji} {s.label}
            </span>
            <span>{slotText(slotOf(body, s.key))}</span>
          </p>
        ))}
      {log && <p>{[log.pain !== null && `통증 ${PAINS[log.pain]}`, log.symptoms.map(symptomName).join(", ")].filter(Boolean).join(" · ")}</p>}
    </div>
  );
}
