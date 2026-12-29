"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, cx, inputClass } from "@/components/ui";
import { CYCLE_MOODS, FLOWS, MEMO_MAX, PAINS, SYMPTOMS, symptomName, type CycleLog } from "@/lib/cycle";
import { grow } from "@/lib/grow";
import { saveCycleLog, type LogInput } from "@/app/cycle-actions";

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-95",
        on ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-600 ring-1 ring-inset ring-brand-100",
      )}
    >
      {children}
    </button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 px-1 text-xs font-semibold text-stone-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

/** 하루 기록 칸. 저장된 기록이 바뀌면 부모가 key로 새로 그려요. */
export function CycleLogForm({ day, log, partnerName, onSaved }: { day: string; log: CycleLog | null; partnerName: string; onSaved?: () => void }) {
  const first: LogInput = { flow: log?.flow ?? null, pain: log?.pain ?? null, symptoms: log?.symptoms ?? [], moods: log?.moods ?? [], memo: log?.memo ?? "" };
  const [v, setV] = useState(first);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const dirty = v.flow !== first.flow || v.pain !== first.pain || v.memo.trim() !== first.memo || !same(v.symptoms, first.symptoms) || !same(v.moods, first.moods);
  const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  const save = () =>
    start(async () => {
      setError(null);
      const r = await saveCycleLog(day, log?.updated_at ?? null, v).catch(() => ({ ok: false, reason: "failed" as const }));
      if (r.ok) onSaved?.();
      else setError(r.reason === "stale" ? "다른 기기에서 먼저 수정했어요. 화면을 새로 열고 다시 적어 주세요." : "저장하지 못했어요. 적은 건 그대로 있어요. 잠시 뒤 다시 눌러 주세요.");
    });

  return (
    <div className="flex flex-col gap-4">
      <Row label="통증">
        {PAINS.map((p, i) => (
          <Chip key={p} on={v.pain === i} onClick={() => setV({ ...v, pain: v.pain === i ? null : i })}>
            {p}
          </Chip>
        ))}
      </Row>
      {/* 증상은 이제 아침·점심·저녁에 적어요. 전에 하루로 적은 것이 있는 날에만 보여 줘서 고칠 수 있게 해요. */}
      {first.symptoms.length > 0 && (
        <Row label="전에 적은 증상">
          {SYMPTOMS.map((s) => (
            <Chip key={s} on={v.symptoms.includes(s)} onClick={() => setV({ ...v, symptoms: flip(v.symptoms, s) })}>
              {symptomName(s)}
            </Chip>
          ))}
        </Row>
      )}
      <Row label="월경량">
        {FLOWS.map((f, i) => (
          <Chip key={f} on={v.flow === i + 1} onClick={() => setV({ ...v, flow: v.flow === i + 1 ? null : i + 1 })}>
            {f}
          </Chip>
        ))}
      </Row>
      <Row label="기분 (나만 봐요)">
        {CYCLE_MOODS.map((m) => (
          <Chip key={m} on={v.moods.includes(m)} onClick={() => setV({ ...v, moods: flip(v.moods, m) })}>
            {m}
          </Chip>
        ))}
      </Row>
      <label>
        <span className="mb-1.5 block px-1 text-xs font-semibold text-stone-500">메모 (나만 봐요)</span>
        <textarea ref={(el) => grow(el)} value={v.memo} onChange={(e) => setV({ ...v, memo: e.target.value })} maxLength={MEMO_MAX} rows={2} placeholder="예: 약 먹고 괜찮아짐" className={cx(inputClass, "field-sizing-content min-h-[4.5rem] resize-none")} />
      </label>
      {error && (
        <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
          {error}
        </p>
      )}
      <Button type="button" disabled={!dirty || pending} aria-busy={pending} onClick={save}>
        {pending ? "저장하는 중…" : !dirty && log ? "저장했어요" : "기록 저장하기"}
      </Button>
      {!dirty && (log?.pain ?? 0) >= 2 && (
        <Link href="/mood" className="rounded-2xl bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-700">
          {partnerName}에게 ‘이거 필요해’ 보내기
        </Link>
      )}
    </div>
  );
}
