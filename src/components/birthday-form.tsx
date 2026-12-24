"use client";

import { useState, useTransition } from "react";
import { saveBirthday } from "@/app/actions";
import { cx, inputClass } from "@/components/ui";

const pad = (n: number) => String(n).padStart(2, "0");
/** 그 달의 날 수 (2월은 29일까지) */
const daysIn = (month: string) => new Date(Date.UTC(2028, Number(month), 0)).getUTCDate();

/** 설정: 내 생일. 월과 일을 다 고르면 바로 저장돼요. */
export function BirthdayForm({ value, partnerName }: { value: string | null; partnerName: string }) {
  const [month, setMonth] = useState(value?.slice(0, 2) ?? "");
  const [day, setDay] = useState(value?.slice(3) ?? "");
  const [result, setResult] = useState<"saved" | "cleared" | "failed" | null>(null);
  const [pending, start] = useTransition();

  const change = (m: string, d: string) => {
    // 31일을 고른 채 2월로 바꾸면 날을 다시 고르게 비워요
    const fits = !m || !d || Number(d) <= daysIn(m);
    const nextDay = fits ? d : "";
    setMonth(m);
    setDay(nextDay);
    setResult(null);
    const full = !!m && !!nextDay;
    if (!full && (m || nextDay)) return;
    start(async () => {
      const ok = await saveBirthday(full ? `${m}-${nextDay}` : null).catch(() => false);
      setResult(ok ? (full ? "saved" : "cleared") : "failed");
    });
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <select aria-label="생일 월" value={month} disabled={pending} onChange={(e) => change(e.target.value, e.target.value ? day : "")} className={inputClass}>
          <option value="">월</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={pad(i + 1)}>
              {i + 1}월
            </option>
          ))}
        </select>
        <select aria-label="생일 일" value={day} disabled={pending || !month} onChange={(e) => change(month, e.target.value)} className={cx(inputClass, "disabled:opacity-50")}>
          <option value="">일</option>
          {Array.from({ length: month ? daysIn(month) : 31 }, (_, i) => (
            <option key={i} value={pad(i + 1)}>
              {i + 1}일
            </option>
          ))}
        </select>
      </div>
      <p role="status" className={cx("mt-2 break-keep px-1 text-xs leading-5", result === "failed" ? "font-semibold text-danger-600" : result ? "font-semibold text-brand-500" : "text-stone-500")}>
        {pending
          ? "저장 중…"
          : result === "saved"
            ? "✓ 저장했어요. 생일에 두 사람 홈이 축하 화면으로 바뀌어요."
            : result === "cleared"
              ? "생일을 지웠어요."
              : result === "failed"
                ? "저장하지 못했어요. 잠시 뒤 다시 골라 주세요."
                : month && !day
                  ? "일도 골라 주세요."
                  : `생일이 되면 나와 ${partnerName}의 홈에서 축하해 줘요. ‘월’로 되돌리면 지워져요.`}
      </p>
    </>
  );
}
