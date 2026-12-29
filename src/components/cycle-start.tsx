"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { startCycle, type CycleResult } from "@/app/cycle-actions";
import { ConsentCheck } from "@/components/consent-check";
import { CYCLE_CONSENT } from "@/lib/consent";
import { Button, Card, cx, inputClass } from "@/components/ui";

const SHARES = (name: string) =>
  [
    { key: "dates", title: "월경 날짜만 보여 주기", desc: `${name}에게 월경 기간과 다음 예정일이 보이고, 예정일 전에 알림도 가요` },
    { key: "all", title: "배란 예상일과 몸 상태까지 보여 주기", desc: "가임기, 배란 예상일, 통증, 아침·점심·저녁 컨디션도 보여요" },
    { key: "none", title: "나만 보기", desc: `${name}에게는 이 달력을 쓰는 것도 보이지 않아요` },
  ] as const;

export const periodError = (r: CycleResult) =>
  r.reason === "date"
    ? "날짜를 다시 확인해 주세요. 오늘 이후 날짜는 안 돼요."
    : r.reason === "near"
      ? "2주 안에 시작일이 두 번 있어요. 날짜를 확인해 주세요."
      : r.reason === "gone"
        ? "이미 지운 기록이에요. 화면을 새로 열어 주세요."
        : "저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.";

/** 처음 켜기 */
export function CycleStart({ today, partnerName }: { today: string; partnerName: string }) {
  const [starts, setStarts] = useState([""]);
  const [cycle, setCycle] = useState("");
  const [length, setLength] = useState("");
  const [share, setShare] = useState<"none" | "dates" | "all" | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () => {
    const c = cycle ? Number(cycle) : null;
    const l = length ? Number(length) : 5;
    if (c !== null && !(Number.isInteger(c) && c >= 15 && c <= 60)) return setError("평소 월경 주기는 15일에서 60일 사이로 적어 주세요.");
    if (!(Number.isInteger(l) && l >= 1 && l <= 14)) return setError("월경 기간은 1일에서 14일 사이로 적어 주세요.");
    if (!share) return setError(`${partnerName}에게 보여 줄 것을 골라 주세요.`);
    if (!agreed) return setError("바로 위 ‘기록 저장 동의’에 체크해 주세요.");
    setError(null);
    start(async () => {
      const r = await startCycle({ starts: starts.filter(Boolean), usualCycle: c, usualPeriod: l, share, agreed }).catch((): CycleResult => ({ ok: false, reason: "failed" }));
      if (!r.ok) setError(periodError(r));
    });
  };

  return (
    <>
      <p className="-mt-3 break-keep text-sm leading-6 text-stone-500">월경 시작일만 적으면 다음 월경 예정일과 배란 예상일을 계산해 드려요.</p>
      <Card>
        <h2 className="text-[15px] font-bold text-stone-800">최근 월경 시작일</h2>
        <p className="mb-3 mt-0.5 break-keep text-xs leading-5 text-stone-500">세 번쯤 적으면 더 잘 맞아요. 기억나는 것만 적어도 돼요.</p>
        <div className="flex flex-col gap-2">
          {starts.map((s, i) => (
            <input key={i} type="date" aria-label={`월경 시작일 ${i + 1}`} max={today} value={s} onChange={(e) => setStarts(starts.map((x, j) => (j === i ? e.target.value : x)))} className={inputClass} />
          ))}
          {starts.length < 6 && (
            <button type="button" onClick={() => setStarts([...starts, ""])} className="inline-flex items-center justify-center gap-1 rounded-full py-2 text-sm font-semibold text-brand-600">
              <Plus className="size-4" /> 그 전 날짜도 적기
            </button>
          )}
        </div>
      </Card>
      <Card>
        <h2 className="text-[15px] font-bold text-stone-800">평소에는 어때요?</h2>
        <p className="mb-3 mt-0.5 break-keep text-xs leading-5 text-stone-500">모르면 비워 두세요. 기록이 쌓이면 저절로 맞춰져요.</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-stone-500">
            <span className="mb-1.5 block px-1">월경 주기 (일)</span>
            <input type="number" inputMode="numeric" min={15} max={60} placeholder="28" value={cycle} onChange={(e) => setCycle(e.target.value)} className={inputClass} />
          </label>
          <label className="text-xs font-semibold text-stone-500">
            <span className="mb-1.5 block px-1">월경 기간 (일)</span>
            <input type="number" inputMode="numeric" min={1} max={14} placeholder="5" value={length} onChange={(e) => setLength(e.target.value)} className={inputClass} />
          </label>
        </div>
      </Card>
      <Card>
        <h2 className="text-[15px] font-bold text-stone-800">{partnerName}에게 보여 줄 것</h2>
        <p className="mb-3 mt-0.5 text-xs leading-5 text-stone-500">언제든 바꿀 수 있어요. 기분, 월경량, 메모와 수면 시간 같은 하루 기록은 늘 나만 봐요.</p>
        <div role="radiogroup" aria-label="보여 줄 것" className="flex flex-col gap-2">
          {SHARES(partnerName).map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={share === o.key}
              onClick={() => setShare(o.key)}
              className={cx("rounded-2xl px-4 py-3 text-left ring-inset transition", share === o.key ? "bg-brand-50 ring-2 ring-brand-400" : "ring-1 ring-brand-100")}
            >
              <span className="block text-[15px] font-semibold text-stone-800">{o.title}</span>
              <span className="block break-keep text-xs leading-5 text-stone-500">{o.desc}</span>
            </button>
          ))}
        </div>
      </Card>
      <Card>
        <h2 className="mb-2 text-[15px] font-bold text-stone-800">기록 저장 동의</h2>
        <ConsentCheck text={CYCLE_CONSENT} label="월경과 컨디션 기록을 저장하는 데 동의해요" checked={agreed} onChange={setAgreed} open />
      </Card>
      {error && (
        <p role="alert" className="px-1 text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}
      <Button type="button" size="lg" disabled={pending} aria-busy={pending} onClick={submit}>
        {pending ? "준비하는 중…" : "내 주기 기록하기"}
      </Button>
    </>
  );
}
