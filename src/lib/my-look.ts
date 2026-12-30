"use client";

import { useSyncExternalStore } from "react";
import type { Dot } from "@/lib/dot";

export type Look = Pick<Dot, "skin" | "prop" | "bg" | "glasses">;
/** at: 서버가 저장한 시각. 저장하는 중이면 null */
type Kept = { look: Look; at: number | null };

/** 화면이 새로고침돼도 남게, 앱을 켜 둔 동안만 기억해요 */
const KEY = "my-look";
const watchers = new Set<() => void>();
let kept: Kept | null | undefined;

function read(): Kept | null {
  if (kept !== undefined) return kept;
  kept = null;
  try {
    const old = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Kept | null;
    if (old?.look && typeof old.at === "number") kept = old;
  } catch {
    // 저장소를 못 쓰는 브라우저면 이번 화면에서만 기억해요
  }
  return kept;
}

/** 방금 고른 모습을 기억해요. null이면 잊어요 */
export function keepLook(next: Kept | null) {
  kept = next;
  try {
    if (next?.at) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch {
    // 위와 같아요
  }
  watchers.forEach((f) => f());
}

const watch = (f: () => void) => {
  watchers.add(f);
  return () => {
    watchers.delete(f);
  };
};

/** 내 캐릭터의 지금 모습. 화면이 내가 고르기 전에 그려진 것이면(asOf) 고른 모습으로 바꿔 줘요. */
export function useMyLook(dot: Dot, asOf: number): Dot {
  const mine = useSyncExternalStore(watch, read, () => null);
  return mine && (mine.at === null || mine.at > asOf) ? { ...dot, ...mine.look } : dot;
}
