"use client";

import { useState, useTransition } from "react";
import { saveBirthday } from "@/app/actions";
import { cx, inputClass } from "@/components/ui";

const pad = (n: number) => String(n).padStart(2, "0");
/** 그 달의 날 수. 해를 안 골랐으면 2월은 29일까지 */
const daysIn = (year: string, month: string) => new Date(Date.UTC(Number(year) || 2028, Number(month), 0)).getUTCDate();
const box = cx(inputClass, "!px-3 disabled:opacity-50");

/** 설정: 내 생일. 월과 일을 다 고르면 바로 저장돼요. 태어난 해는 안 골라도 돼요. */
export function BirthdayForm({ value, partnerName, thisYear }: { value: string | null; partnerName: string; thisYear: number }) {
  const md = value?.slice(-5) ?? "";
  const [picked, setPicked] = useState({ y: value && value.length > 5 ? value.slice(0, 4) : "", m: md.slice(0, 2), d: md.slice(3) });
  const [result, setResult] = useState<"saved" | "cleared" | "failed" | null>(null);
  const [pending, start] = useTransition();
  const { y, m, d } = picked;

  const change = (part: Partial<typeof picked>) => {
    const next = { ...picked, ...part };
    if (part.m === "") Object.assign(next, { y: "", d: "" }); // ‘월’로 되돌리면 다 지워요
    // 31일을 고른 채 2월로 바꾸면 날을 다시 고르게 비워요
    if (next.m && Number(next.d) > daysIn(next.y, next.m)) next.d = "";
    setPicked(next);
    setResult(null);
    const full = !!next.m && !!next.d;
    if (!full && part.m !== "") return;
    start(async () => {
      const ok = await saveBirthday(full ? `${next.y ? `${next.y}-` : ""}${next.m}-${next.d}` : null).catch(() => false);
      setResult(ok ? (full ? "saved" : "cleared") : "failed");
    });
  };

  const hint = pending
    ? "저장 중…"
    : result === "saved"
      ? "✓ 저장했어요. 생일에 두 사람 홈이 축하 화면으로 바뀌어요."
      : result === "cleared"
        ? "생일을 지웠어요."
        : result === "failed"
          ? "저장하지 못했어요. 날짜를 확인하고 다시 골라 주세요."
          : (y || m) && !(m && d)
            ? "월과 일까지 고르면 저장돼요."
            : `생일이 되면 나와 ${partnerName}의 홈에서 축하해 줘요. 태어난 해는 안 골라도 돼요. ‘월’로 되돌리면 지워져요.`;

  return (
    <>
      <div className="grid grid-cols-[1.25fr_1fr_1fr] gap-2">
        <select aria-label="태어난 해" value={y} disabled={pending} onChange={(e) => change({ y: e.target.value })} className={box}>
          <option value="">년</option>
          {Array.from({ length: thisYear - 1949 }, (_, i) => (
            <option key={i} value={thisYear - i}>
              {thisYear - i}년
            </option>
          ))}
        </select>
        <select aria-label="생일 월" value={m} disabled={pending} onChange={(e) => change({ m: e.target.value })} className={box}>
          <option value="">월</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={pad(i + 1)}>
              {i + 1}월
            </option>
          ))}
        </select>
        <select aria-label="생일 일" value={d} disabled={pending || !m} onChange={(e) => change({ d: e.target.value })} className={box}>
          <option value="">일</option>
          {Array.from({ length: m ? daysIn(y, m) : 31 }, (_, i) => (
            <option key={i} value={pad(i + 1)}>
              {i + 1}일
            </option>
          ))}
        </select>
      </div>
      <p role="status" className={cx("mt-2 break-keep px-1 text-xs leading-5", result === "failed" ? "font-semibold text-danger-600" : result ? "font-semibold text-brand-500" : "text-stone-500")}>
        {hint}
      </p>
    </>
  );
}
