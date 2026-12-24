"use client";

import { useEffect, useState } from "react";

export type CareDays = { /** 상대 이름. 내 기록이면 null */ name: string | null; days: Set<string> };
const NONE: CareDays = { name: null, days: new Set() };

/** 월경 예정 기간. 볼 수 있는 사람에게만 오고, 없으면 빈 목록이라 아무것도 안 보여요. */
export function useCareDays(): CareDays {
  const [care, setCare] = useState(NONE);
  useEffect(() => {
    let live = true;
    fetch("/api/cycle")
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => live && Array.isArray(r?.days) && setCare({ name: r.name, days: new Set(r.days) }))
      .catch(() => {});
    return () => void (live = false);
  }, []);
  return care;
}

/** 고른 날이 예정 기간과 겹칠 때. 기분을 단정하지 않고 챙길 것만 말해요. */
export function CareHint({ care }: { care: CareDays }) {
  return (
    <p className="break-keep rounded-2xl bg-brand-50 px-3 py-2.5 text-xs leading-5 text-stone-600">
      🌷 {care.name ? `${care.name} 월경 예정 기간과 겹쳐요. 오래 걷는 코스는 줄이고 쉴 곳을 넣어 두면 좋아요.` : "내 월경 예정 기간과 겹쳐요. 쉬어 갈 곳을 넣어 두면 편해요."} <span className="text-stone-500">이 안내는 나에게만 보여요.</span>
    </p>
  );
}
