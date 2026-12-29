"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { BodyConsent } from "@/components/body-consent";
import { DidFold } from "@/components/body-did";
import { Sleep, SleepFold } from "@/components/body-sleep";
import { SlotForm } from "@/components/body-slot";
import { NoteSheet } from "@/components/note-sheet";
import { cx } from "@/components/ui";
import { SLOTS, slotFilled, slotOf, slotPatch, type BodyDay, type BodyPatch, type SlotKey } from "@/lib/body";
import { useBodyDay } from "@/lib/use-body-day";

type Now = { slot: SlotKey; day: BodyDay; agreed: boolean; did: string[]; usualSleep: number };

/**
 * 홈의 한 줄: 지금 때의 컨디션을 홈에서 바로 적어요. 기록하는 사람에게만 나와요.
 * 홈은 이 기기에 저장되는 화면이라, 내용은 홈에 넣지 않고 /api/cycle/body에서 따로 불러와요.
 * stamp: 홈을 새로 그릴 때마다 바뀌어서, 앱을 다시 열거나 때가 바뀌면 다시 물어봐요.
 */
export function BodyLine({ stamp }: { stamp: number }) {
  const [now, setNow] = useState<Now | null>();
  const [open, setOpen] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let live = true;
    fetch("/api/cycle/body")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      // 적는 동안에는 바꾸지 않아요. 방금 누른 것이 옛 값으로 돌아가거나, 자정을 넘겨 다른 때의 칸이 되지 않게.
      .then((r: Now | null) => live && !busy.current && setNow(r));
    return () => void (live = false);
  }, [stamp]);

  // 불러오는 동안 자리를 비워 둬요 (아래 칸들이 밀리지 않게)
  if (now === undefined) return <div aria-hidden className="h-[46px]" />;
  if (!now) return null;
  const toggle = (v: boolean) => {
    busy.current = v;
    setOpen(v);
  };
  return <Line key={`${now.day.day}:${now.slot}`} now={now} open={open} onOpen={toggle} onChange={setNow} />;
}

function Line({ now, open, onOpen, onChange }: { now: Now; open: boolean; onOpen: (v: boolean) => void; onChange: (fn: (v: Now | null | undefined) => Now | null | undefined) => void }) {
  const { day, change, error } = useBodyDay(now.day, (patch) => onChange((v) => v && { ...v, day: { ...v.day, ...patch } }));
  const s = SLOTS.find((x) => x.key === now.slot)!;
  return (
    <>
      {slotFilled(slotOf(day, now.slot)) ? (
        <button type="button" onClick={() => onOpen(true)} className="-my-3 flex w-fit items-center gap-1 rounded-full py-2 pr-4 text-xs font-semibold text-stone-500">
          <Check className="size-3.5 text-brand-500" strokeWidth={3} /> {s.label} 컨디션 적었어요 <span className="pl-0.5 font-bold text-brand-600">수정</span>
        </button>
      ) : (
        <button type="button" onClick={() => onOpen(true)} className="flex h-[46px] w-full items-center gap-2.5 rounded-full bg-white/90 pl-4 pr-3 text-left shadow-soft ring-1 ring-brand-200 transition active:scale-[0.98]">
          <span aria-hidden className="text-lg leading-none">
            {s.emoji}
          </span>
          <span className="min-w-0 flex-1 text-[15px] font-semibold text-stone-800">{s.label} 컨디션 어때요?</span>
          <span className="flex items-center text-sm font-bold text-brand-600">
            적기 <ChevronRight className="size-4" />
          </span>
        </button>
      )}
      {open && (
        <NoteSheet title={now.slot === "am" || !now.agreed ? `${s.emoji} ${s.label} 컨디션` : "컨디션"} onClose={() => onOpen(false)}>
          {now.agreed ? <Today now={now} day={day} error={error} onChange={change} /> : <BodyConsent onAgreed={() => onChange((v) => v && { ...v, agreed: true })} />}
        </NoteSheet>
      )}
    </>
  );
}

/** 창 안: 지금 때의 칸이 먼저 보이고, 지나간 때는 위에서 골라요. 아직 안 온 때는 보이지 않아요. */
function Today({ now, day, error, onChange }: { now: Now; day: BodyDay; error: boolean; onChange: (patch: BodyPatch) => void }) {
  const [slot, setSlot] = useState(now.slot);
  // 창을 열었을 때 잠이 비어 있었으면, 적은 뒤에도 닫을 때까지는 보여요
  const [noSleep] = useState(day.sleep_min === null);
  const slots = SLOTS.slice(0, SLOTS.findIndex((s) => s.key === now.slot) + 1);
  const sleep = { saved: day.sleep_min, usual: now.usualSleep, onSave: (sleep_min: number | null) => onChange({ sleep_min }) };
  return (
    <>
      {slots.length > 1 && (
        <div role="group" aria-label="언제" className="flex gap-0.5 rounded-full bg-brand-50 p-1">
          {slots.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={slot === s.key}
              onClick={() => setSlot(s.key)}
              className={cx("flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full py-2 text-sm font-semibold transition", slot === s.key ? "bg-white text-stone-900 shadow-soft" : "text-stone-500")}
            >
              {s.emoji} {s.label}
              {slotFilled(slotOf(day, s.key)) && <Check role="img" aria-label="적었어요" className="size-3.5 text-brand-500" strokeWidth={3} />}
            </button>
          ))}
        </div>
      )}
      {now.slot === "am" && <Sleep key={day.sleep_min ?? "none"} ask {...sleep} />}
      <SlotForm key={slot} day={day} slot={slot} onChange={(p) => onChange(slotPatch(slot, p))} />
      {now.slot !== "am" && (noSleep || slot === "am") && <SleepFold {...sleep} />}
      {now.slot === "pm" && <DidFold day={day} options={now.did} onChange={onChange} />}
      {error && (
        <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
          저장하지 못해서 되돌렸어요. 다시 눌러 주세요.
        </p>
      )}
      <p className="text-center text-xs leading-5 text-stone-500">
        누르면 바로 저장돼요. 잘못 눌렀으면 다시 눌러서 고쳐요.
        <br />
        <Link href="/cycle" className="inline-flex items-center py-1 font-semibold text-brand-600">
          지난 날은 챙김 달력에서 <ChevronRight className="size-3.5" />
        </Link>
      </p>
    </>
  );
}
