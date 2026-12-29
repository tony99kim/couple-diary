"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { agreeCycle, clearCycle, deletePeriod, savePeriod, saveCycleSettings, type CycleResult } from "@/app/cycle-actions";
import { CycleCalendar, OvulationNote } from "@/components/cycle-calendar";
import { ConsentRows } from "@/components/consent-check";
import { CYCLE_CONSENT } from "@/lib/consent";
import { CycleLogForm } from "@/components/cycle-log";
import { periodError } from "@/components/cycle-start";
import { BodyConsent } from "@/components/body-consent";
import { BodyDayForm } from "@/components/body-day";
import { ConfirmDelete } from "@/components/confirm-delete";
import { NoteSheet } from "@/components/note-sheet";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { didOptions, emptyDay, factorsFilled, slotsFilled, type BodyDay, type SlotKey } from "@/lib/body";
import { addDays, buildCycle, daysBetween, headline, monthDay, type CycleLog, type CycleSettings, type Period } from "@/lib/cycle";

type Saved = Period & { id: string };
type Sheet = { kind: "period"; period: Saved | null; start: string; end: string } | { kind: "day"; day: string } | { kind: "history" } | null;
const FAIL: CycleResult = { ok: false, reason: "failed" };

/** 기록하는 사람 화면 */
export function CycleMine({ settings, periods, logs, days, now, today, partnerName, agreed, bodyAgreed }: {
  settings: CycleSettings;
  periods: Saved[];
  logs: CycleLog[];
  days: BodyDay[];
  /** 지금 컨디션을 적을 때 (새벽에는 전날 저녁) */
  now: { day: string; slot: SlotKey };
  today: string;
  partnerName: string;
  agreed: boolean;
  /** 컨디션이 들어간 새 내용에도 동의했는지 */
  bodyAgreed: boolean;
}) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const view = buildCycle({ periods, usual_cycle: settings.usual_cycle, usual_period: settings.usual_period, ovulation: settings.track_ovulation }, today);
  const byDay = new Map(logs.map((l) => [l.day, l]));
  const bodyByDay = new Map(days.map((d) => [d.day, d]));
  const bodyOf = (d: string) => bodyByDay.get(d) ?? emptyDay(d);
  const recorded = new Set([...byDay.keys(), ...days.filter((d) => slotsFilled(d) || factorsFilled(d)).map((d) => d.day)]);
  const h = headline(view, true);
  const last = view.last as (Saved & { end: string }) | null;
  // 종료일을 아직 안 적었고, 시작한 지 오래되지 않았으면 "끝났어요"를 보여요
  const open = last && !last.end_on && daysBetween(last.start_on, today) < 14 ? last : null;
  const newPeriod = (start: string): Sheet => ({ kind: "period", period: null, start, end: "" });
  const edit = (p: Saved, end = p.end_on ?? ""): Sheet => ({ kind: "period", period: p, start: p.start_on, end });
  const day = sheet?.kind === "day" ? sheet.day : null;
  const dayPeriod = day ? periods.find((p) => p.start_on <= day && day <= (p.end_on ?? addDays(p.start_on, view.periodLength - 1))) : undefined;

  return (
    <>
      {!agreed && <AskConsent />}
      {agreed && (
        <Card>
          <h2 className="text-[15px] font-bold text-stone-800">{now.day === today ? "오늘" : "어제"} 컨디션</h2>
          {bodyAgreed ? (
            <>
              <p className="mb-3 mt-0.5 text-xs leading-5 text-stone-500">누르면 바로 저장돼요. 놓친 때는 비워 둬도 괜찮아요.</p>
              <BodyDayForm key={`${now.day}:${now.slot}`} saved={bodyOf(now.day)} now={now.slot} options={didOptions(days, now.day)} usualSleep={settings.usual_sleep} partnerName={partnerName} />
            </>
          ) : (
            <div className="mt-1.5">
              <BodyConsent />
            </div>
          )}
        </Card>
      )}
      <Card>
        <p className="text-[13px] font-semibold text-stone-500">{h.label}</p>
        <p className="text-[34px] font-extrabold leading-tight tracking-tight text-brand-600">{h.big}</p>
        <p className="mt-1 break-keep text-[13px] leading-5 text-stone-500">{h.sub}</p>
        <div className="mt-4 flex gap-2">
          {open && (
            <Button type="button" variant={view.periodDay ? "primary" : "soft"} className="flex-1" onClick={() => setSheet(edit(open, today))}>
              월경 끝났어요
            </Button>
          )}
          {!view.periodDay && (
            <Button type="button" className="flex-1" onClick={() => setSheet(newPeriod(today))}>
              월경 시작했어요
            </Button>
          )}
        </div>
      </Card>

      <CycleCalendar
        today={today}
        marks={view.marks}
        dots={recorded}
        dotLabel="기록한 날"
        ovulation={settings.track_ovulation}
        onDay={{ open: (d) => setSheet({ kind: "day", day: d }), canOpen: (d) => d <= today }}
      />
      {settings.track_ovulation && <OvulationNote />}

      <Card>
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-stone-800">통증 · 월경량 · 기분 · 메모</span>
              <span className="block break-keep text-xs leading-5 text-stone-500">{byDay.has(today) ? "오늘 적은 것이 있어요" : "적고 싶은 날에만 오늘 것을 적어요"}</span>
            </span>
            <ChevronDown className="size-5 shrink-0 text-stone-400 transition group-open:rotate-180" />
          </summary>
          <div className="mt-4">
            <CycleLogForm key={`${today}:${byDay.get(today)?.updated_at ?? ""}`} day={today} log={byDay.get(today) ?? null} partnerName={partnerName} />
          </div>
        </details>
      </Card>

      <Link href="/cycle/review">
        <Card className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-stone-800">돌아보기</span>
            <span className="block break-keep text-xs leading-5 text-stone-500">내 주기와 컨디션, 자주 겪은 증상을 모아 봐요. 나만 볼 수 있어요</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-stone-400" />
        </Card>
      </Link>

      <button type="button" onClick={() => setSheet({ kind: "history" })} className="text-left">
        <Card className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-stone-800">지난 기록</span>
            <span className="block break-keep text-xs leading-5 text-stone-500">
              {view.measured ? `평균 주기 ${view.cycle}일 · 월경 기간 ${view.periodLength}일` : `아직은 ${view.cycle}일 주기로 계산해요. 두 번 이상 적으면 내 주기에 맞춰져요`}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-stone-400" />
        </Card>
      </button>

      <Sharing settings={settings} partnerName={partnerName} />

      {sheet?.kind === "period" && <PeriodSheet key={sheet.period?.id ?? "new"} {...sheet} today={today} onClose={() => setSheet(null)} />}
      {sheet?.kind === "history" && (
        <NoteSheet title="지난 기록" onClose={() => setSheet(null)}>
          {periods.length === 0 && <p className="py-4 text-center text-sm text-stone-500">아직 적은 날짜가 없어요.</p>}
          <ul className="flex flex-col">
            {periods.map((p, i) => {
              const older = periods[i + 1];
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => setSheet(edit(p))} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left active:bg-brand-50/60">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-stone-800">
                        {p.start_on.slice(0, 4) !== today.slice(0, 4) && `${p.start_on.slice(0, 4)}년 `}
                        {monthDay(p.start_on)}
                        {p.end_on ? ` ~ ${monthDay(p.end_on)}` : " 시작"}
                      </span>
                      <span className="block text-xs leading-5 text-stone-500">
                        {[p.end_on ? `${daysBetween(p.start_on, p.end_on) + 1}일 동안` : "종료일을 안 적었어요", older && `앞 월경에서 ${daysBetween(older.start_on, p.start_on)}일 만`].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <ChevronRight className="size-4 text-stone-300" />
                  </button>
                </li>
              );
            })}
          </ul>
          <Button type="button" variant="soft" onClick={() => setSheet(newPeriod(""))}>
            빠진 날짜 적기
          </Button>
        </NoteSheet>
      )}
      {day && (
        <NoteSheet title={`${monthDay(day)} 기록`} closeOnBackdrop={false} onClose={() => setSheet(null)}>
          {dayPeriod ? (
            <Button type="button" variant="soft" size="sm" onClick={() => setSheet(edit(dayPeriod, dayPeriod.end_on ?? day))}>
              월경 날짜 수정
            </Button>
          ) : (
            <Button type="button" variant="soft" size="sm" onClick={() => setSheet(newPeriod(day))}>
              이날 월경 시작했어요
            </Button>
          )}
          {bodyAgreed && <BodyDayForm key={day} saved={bodyOf(day)} now={null} options={didOptions(days, day)} usualSleep={settings.usual_sleep} partnerName={partnerName} />}
          <CycleLogForm key={`${day}:${byDay.get(day)?.updated_at ?? ""}`} day={day} log={byDay.get(day) ?? null} partnerName={partnerName} onSaved={() => setSheet(null)} />
        </NoteSheet>
      )}
    </>
  );
}

/** 동의를 받기 전부터 쓰던 사람에게 한 번 물어봐요. 기록은 그대로예요. */
function AskConsent() {
  const [error, setError] = useState(false);
  const [pending, run] = useTransition();
  return (
    <Card>
      <h2 className="text-[15px] font-bold text-stone-800">월경 기록을 계속 저장해도 될까요?</h2>
      <p className="mb-3 mt-0.5 break-keep text-xs leading-5 text-stone-500">건강 정보라서 한 번 따로 여쭤봐요. 원하지 않으면 맨 아래 ‘내 기록 모두 삭제’로 지울 수 있어요.</p>
      <ConsentRows text={CYCLE_CONSENT} className="mb-3" />
      {error && (
        <p role="alert" className="mb-2 px-1 text-xs font-semibold text-danger-600">
          저장하지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      <Button
        type="button"
        className="w-full"
        disabled={pending}
        onClick={() =>
          run(async () => {
            setError(false);
            const r = await agreeCycle().catch(() => FAIL);
            if (!r.ok) setError(true);
          })
        }
      >
        {pending ? "저장하는 중…" : "동의해요"}
      </Button>
    </Card>
  );
}

function PeriodSheet({ period, start: s0, end: e0, today, onClose }: { period: Saved | null; start: string; end: string; today: string; onClose: () => void }) {
  const [start, setStart] = useState(s0);
  const [end, setEnd] = useState(e0);
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();
  const go = (job: () => Promise<CycleResult>) =>
    run(async () => {
      setError(null);
      const r = await job().catch(() => FAIL);
      if (r.ok) onClose();
      else setError(periodError(r));
    });
  return (
    <NoteSheet title={period ? "월경 날짜 수정" : "월경 시작일"} onClose={onClose}>
      <label className="text-xs font-semibold text-stone-500">
        <span className="mb-1.5 block px-1">시작일</span>
        <input type="date" max={today} value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
      </label>
      <label className="text-xs font-semibold text-stone-500">
        <span className="mb-1.5 block px-1">종료일 (아직이면 비워 두세요)</span>
        <input type="date" min={start || undefined} max={today} value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
      </label>
      {error && (
        <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
          {error}
        </p>
      )}
      <Button type="button" disabled={pending || !start} aria-busy={pending} onClick={() => go(() => savePeriod({ id: period?.id, start, end: end || null }))}>
        {pending ? "저장하는 중…" : "저장하기"}
      </Button>
      {period && (
        <ConfirmDelete
          label="이 기록 삭제"
          title="이 월경 기록을 삭제할까요?"
          desc="다음 예정일도 이 기록 없이 다시 계산돼요. 되돌릴 수 없어요."
          disabled={pending}
          onConfirm={() => go(() => deletePeriod(period.id))}
          className="self-center"
        />
      )}
    </NoteSheet>
  );
}

function Sharing({ settings, partnerName }: { settings: CycleSettings; partnerName: string }) {
  const [busy, run] = useTransition();
  const [error, setError] = useState(false);
  // 누르자마자 바뀌어 보이고, 저장에 실패하면 되돌려요
  const [local, setLocal] = useState<Partial<CycleSettings>>({});
  const now = { ...settings, ...local };
  const change = (patch: Partial<CycleSettings>) => {
    if (busy) return;
    setError(false);
    setLocal(patch);
    run(async () => {
      const r = await saveCycleSettings(patch).catch(() => FAIL);
      if (!r.ok) setError(true);
      setLocal({});
    });
  };
  const rows: { field: keyof CycleSettings; label: string; desc: string; on: boolean; off?: boolean }[] = [
    { field: "share_dates", label: "월경 기간과 다음 예정일", desc: "예정일 전에 알림이 가고, 상대가 일정을 잡을 때도 보여요", on: now.share_dates },
    {
      field: "share_ovulation",
      label: "배란 예상일과 가임기",
      desc: !now.track_ovulation ? "아래에서 배란 예상일 계산을 켜면 고를 수 있어요" : now.share_dates ? "계산한 예상 날짜가 보여요" : "월경 날짜를 보여 줄 때만 켤 수 있어요",
      on: now.share_dates && now.track_ovulation && now.share_ovulation,
      off: !now.share_dates || !now.track_ovulation,
    },
    { field: "share_body", label: "아침·점심·저녁 컨디션", desc: "몸, 속, 심장과 증상이 보여요. 잠, 물 같은 하루 기록은 보이지 않아요", on: now.share_body },
    { field: "share_symptoms", label: "통증", desc: "전에 하루로 적은 증상도 함께 보여요. 기분, 월경량, 메모는 보이지 않아요", on: now.share_symptoms },
  ];
  return (
    <Card>
      <h2 className="text-[15px] font-bold text-stone-800">{partnerName}에게 보이는 것</h2>
      <ul className="mt-1">
        {rows.map(({ field, ...r }) => (
          <Switch key={field} {...r} onClick={() => change({ [field]: !now[field] })} />
        ))}
      </ul>
      <div className="mt-2 border-t border-brand-100 pt-2">
        <ul>
          <Switch label="배란 예상일 계산하기" desc="피임약을 먹는 중이면 맞지 않으니 꺼 두세요" on={now.track_ovulation} onClick={() => change({ track_ovulation: !now.track_ovulation })} />
        </ul>
      </div>
      {error && (
        <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
          바꾸지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      <div className="mt-3 flex justify-center">
        <ConfirmDelete
          label="내 기록 모두 삭제"
          title="월경 기록을 모두 삭제할까요?"
          desc="지금까지 적은 날짜와 몸 상태, 저장 동의가 모두 지워지고 되돌릴 수 없어요."
          confirmLabel="모두 삭제"
          disabled={busy}
          onConfirm={() =>
            run(async () => {
              const r = await clearCycle().catch(() => FAIL);
              if (!r.ok) setError(true);
            })
          }
        />
      </div>
    </Card>
  );
}

function Switch({ label, desc, on, off, onClick }: { label: string; desc: string; on: boolean; off?: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={off} onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-1 py-2.5 text-left disabled:opacity-50">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-stone-800">{label}</span>
          <span className="block break-keep text-xs leading-5 text-stone-500">{desc}</span>
        </span>
        <span aria-hidden className={cx("flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition", on ? "bg-brand-500" : "bg-stone-200")}>
          <span className={cx("size-6 rounded-full bg-[#fff] shadow transition", on && "translate-x-5")} />
        </span>
      </button>
    </li>
  );
}
