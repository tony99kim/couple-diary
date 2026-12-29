import { shiftDay } from "./time.ts";

/** 이 기기에서 마지막으로 본 업데이트 소식의 번호 */
const KEY = "updates-seen";

/** 처음이면 null. 저장소를 못 쓰면 매번 뜨지 않게 다 본 것으로 쳐요. */
export function readSeen(): number | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? null : Number(v) || 0;
  } catch {
    return Infinity;
  }
}

export function writeSeen(no: number) {
  try {
    if (no > (readSeen() ?? 0)) localStorage.setItem(KEY, String(no));
  } catch {}
}

/**
 * 팝업에 띄울 소식. releases는 새것부터.
 * seen이 null이면 이 기기에서 처음이에요. 지난 소식을 쏟아 내지 않게 가장 새로운 날과 그 앞 이틀 것만 보여 줘요.
 */
export function unseenReleases<T extends { no: number; date: string }>(releases: T[], seen: number | null): T[] {
  if (seen !== null) return releases.filter((r) => r.no > seen);
  const from = releases[0] ? shiftDay(releases[0].date, -2) : "";
  return releases.filter((r) => r.date >= from);
}
