"use client";

import { useState, useTransition } from "react";
import { saveVisitDay } from "@/app/cycle-actions";
import { BodyConsent } from "@/components/body-consent";
import { NoteSheet } from "@/components/note-sheet";
import { Button, inputClass } from "@/components/ui";

export const VISIT_ERROR: Record<string, string> = {
  near: "그날 진료가 이미 있어요.",
  date: "오늘까지의 날짜를 골라 주세요.",
  gone: "다른 기기에서 먼저 바뀌었어요. 다시 열어 주세요.",
};

/** 진료 날 적기와 바꾸기. from이 없으면 새로 적어요. */
export function VisitDaySheet({ from, today, agreed, onClose }: { from?: string; today: string; agreed: boolean; onClose: () => void }) {
  const [day, setDay] = useState(from ?? "");
  const [error, setError] = useState("");
  const [pending, run] = useTransition();
  return (
    <NoteSheet title={from ? "진료 날 바꾸기" : "지난 진료 날"} onClose={onClose}>
      {agreed ? (
        <>
          <input type="date" aria-label="진료 날" max={today} value={day} onChange={(e) => setDay(e.target.value)} className={inputClass} />
          {error && (
            <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
              {error}
            </p>
          )}
          <Button
            type="button"
            disabled={!day || day === from || pending}
            onClick={() =>
              run(async () => {
                const r = await saveVisitDay(day, from).catch(() => ({ ok: false, reason: "failed" }));
                if (r.ok) onClose();
                else setError(VISIT_ERROR[r.reason ?? ""] ?? "저장하지 못했어요. 다시 눌러 주세요.");
              })
            }
          >
            {pending ? "저장하는 중…" : "저장하기"}
          </Button>
        </>
      ) : (
        <VisitConsent />
      )}
    </NoteSheet>
  );
}

export const VisitConsent = () => <BodyConsent>진료 날과 진료 때 말할 것도 건강 정보라서, 처음 한 번만 여쭤봐요. 상대에게는 보이지 않아요.</BodyConsent>;
