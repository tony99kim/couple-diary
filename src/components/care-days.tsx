"use client";

import { useEffect, useState } from "react";
import { josa } from "@/lib/josa";

export type CareDays = { /** 상대 이름. 내 기록이면 null */ name: string | null; /** 내 기록일 때, 내 날짜를 보고 있는 상대. 안 보여 주면 null */ sharedWith: string | null; days: Set<string> };
const NONE: CareDays = { name: null, sharedWith: null, days: new Set() };

/** 월경 예정 기간. 볼 수 있는 사람에게만 오고, 없으면 빈 목록이라 아무것도 안 보여요. */
export function useCareDays(): CareDays {
  const [care, setCare] = useState(NONE);
  useEffect(() => {
    let live = true;
    fetch("/api/cycle")
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => live && Array.isArray(r?.days) && setCare({ name: r.name, sharedWith: r.sharedWith, days: new Set(r.days) }))
      .catch(() => {});
    return () => void (live = false);
  }, []);
  return care;
}

/** 이 날짜를 누가 볼 수 있는지. 보는 사람마다 사실대로 달라요. */
export const careSeen = (care: CareDays) =>
  care.name ? `${josa(care.name, "이/가")} 보여 준 날짜예요` : care.sharedWith ? `${care.sharedWith}에게도 보여요` : "나만 볼 수 있어요";

/** 고른 날이 예정 기간과 겹칠 때. 기분을 단정하지 않고 챙길 것만 말해요. */
export function CareHint({ care }: { care: CareDays }) {
  return (
    <p className="break-keep rounded-2xl bg-brand-50 px-3 py-2.5 text-xs leading-5 text-stone-600">
      🌷 {care.name ? `${care.name} 월경 예정 기간과 겹쳐요. 오래 걷는 코스는 줄이고 쉴 곳을 넣어 두면 좋아요.` : "내 월경 예정 기간과 겹쳐요. 쉬어 갈 곳을 넣어 두면 편해요."} <span className="text-stone-500">{careSeen(care)}.</span>
    </p>
  );
}
