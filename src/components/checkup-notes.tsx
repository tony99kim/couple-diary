"use client";

import { useState, useTransition } from "react";
import { deleteVisit, finishVisit, saveVisitNotes, undoVisit, type CycleResult } from "@/app/cycle-actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { VISIT_ERROR, VisitConsent, VisitDaySheet } from "@/components/checkup-day";
import { MEMO_MAX, monthDay } from "@/lib/cycle";
import { grow } from "@/lib/grow";
import type { Visit } from "@/lib/checkup";

type Notes = { meds: string; asks: string };
const FIELDS = [
  { key: "meds", label: "약이 바뀐 것", hint: "예: 새로 먹거나 줄인 약" },
  { key: "asks", label: "물어볼 것", hint: "떠오를 때마다 적어 두세요" },
] as const;

/** 다음 진료에 말할 것, 오늘 진료 받았어요, 지난 진료 */
export function VisitNotes({ next, hasNext, visits, today, agreed }: { next: Notes; hasNext: boolean; visits: Visit[]; today: string; agreed: boolean }) {
  const [v, setV] = useState(next);
  // 저장된 값이 밖에서 바뀌면(오늘 진료 받았어요, 되돌리기) 칸도 따라가요
  const [seen, setSeen] = useState(next);
  if (seen.meds !== next.meds || seen.asks !== next.asks) {
    setSeen(next);
    setV(next);
  }
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const dirty = v.meds.trim() !== next.meds || v.asks.trim() !== next.asks;
  const run = (f: () => Promise<CycleResult>) =>
    start(async () => {
      const r = await f().catch((): CycleResult => ({ ok: false }));
      setError(r.ok ? "" : (VISIT_ERROR[r.reason ?? ""] ?? "저장하지 못했어요. 다시 눌러 주세요."));
    });
  const visitedToday = visits[0]?.day === today;

  return (
    <>
      <Card>
        <h2 className="text-[15px] font-bold text-stone-800">진료 때 말할 것</h2>
        {agreed ? (
          <div className="mt-3 flex flex-col gap-3">
            {FIELDS.map((f) => (
              <label key={f.key}>
                <span className="mb-1.5 block px-1 text-xs font-semibold text-stone-500">{f.label}</span>
                <textarea
                  ref={(el) => grow(el)}
                  value={v[f.key]}
                  onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
                  maxLength={MEMO_MAX}
                  rows={1}
                  placeholder={f.hint}
                  className={cx(inputClass, "field-sizing-content min-h-12 resize-none leading-6")}
                />
              </label>
            ))}
            {dirty && (
              <Button type="button" disabled={pending} onClick={() => run(() => saveVisitNotes(v))}>
                {pending ? "저장하는 중…" : "저장하기"}
              </Button>
            )}
            {error && (
              <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
                {error}
              </p>
            )}
            {!dirty &&
              (visitedToday ? (
                <p className="flex items-center justify-between gap-2 rounded-2xl bg-brand-50/60 py-1.5 pl-4 pr-2 text-xs leading-5 text-stone-600">
                  오늘 진료를 적었어요. 이제 다음 진료에 말할 것을 적어요.
                  {!hasNext && (
                    <button type="button" disabled={pending} onClick={() => run(undoVisit)} className="shrink-0 px-2 py-2 font-bold text-brand-600">
                      되돌리기
                    </button>
                  )}
                </p>
              ) : (
                <div>
                  <Button type="button" variant="soft" className="w-full" disabled={pending} onClick={() => run(finishVisit)}>
                    오늘 진료 받았어요
                  </Button>
                  <p className="mt-1.5 break-keep text-center text-xs leading-5 text-stone-500">진료가 끝나면 눌러요. 오늘부터 새로 모으고, 적어 둔 것은 지난 진료에 남아요.</p>
                </div>
              ))}
          </div>
        ) : (
          <div className="mt-2">
            <VisitConsent />
          </div>
        )}
      </Card>

      {visits.length > 0 && (
        <Card>
          <details>
            <summary className="cursor-pointer text-[15px] font-bold text-stone-800">지난 진료 {visits.length}번</summary>
            <ul className="mt-2 divide-y divide-brand-100">
              {visits.map((p) => (
                <li key={p.day} className="py-3">
                  <p className="flex items-center gap-1">
                    <span className="flex-1 text-sm font-bold text-stone-800">
                      {p.day.slice(0, 4) !== today.slice(0, 4) && `${p.day.slice(0, 4)}년 `}
                      {monthDay(p.day)}
                    </span>
                    <button type="button" onClick={() => setEditing(p.day)} className="px-2 py-2 text-xs font-semibold text-brand-600">
                      날짜 수정
                    </button>
                    <ConfirmDelete look="text" title={`${monthDay(p.day)} 진료를 지울까요?`} desc="그날 적은 약과 물어볼 것도 같이 지워져요. 컨디션 기록은 그대로예요." disabled={pending} onConfirm={() => run(() => deleteVisit(p.day))} />
                  </p>
                  {FIELDS.map(
                    (f) =>
                      p[f.key] && (
                        <p key={f.key} className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-stone-600">
                          <span className="text-xs font-semibold text-stone-500">{f.label}</span>
                          <br />
                          {p[f.key]}
                        </p>
                      ),
                  )}
                </li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      {editing && <VisitDaySheet from={editing} today={today} agreed={agreed} onClose={() => setEditing(null)} />}
    </>
  );
}
