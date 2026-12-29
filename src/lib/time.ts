const TZ = "Asia/Seoul";

/** 한국 기준 오늘 날짜 (YYYY-MM-DD) */
export function todayKST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}

/** 새벽 이 시각까지 쓴 기도는 전날의 기도예요 (하루를 마무리하며 쓰는 글이라서) */
export const PRAYER_DAY_START = 4;

/** 지금 쓰는 기도가 며칠의 기도인지 (YYYY-MM-DD) */
export function prayerDay(now = new Date()): string {
  return todayKST(new Date(now.getTime() - PRAYER_DAY_START * 3600000));
}

/** YYYY-MM-DD에서 n일 이동 */
export function shiftDay(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "long", day: "numeric", weekday: "short" }).format(
    new Date(iso),
  );
}

/** YYYY-MM-DD → 12월 9일 (수) */
export function formatDay(day: string): string {
  return formatDate(`${day}T12:00:00+09:00`);
}

/** 지난해 날짜면 연도를 붙여요 (달 이름 없이 날짜만 보이는 곳에 써요). 2027년에 보면 2026년 12월 9일 (수) */
export function formatDateY(iso: string, now = new Date()): string {
  return withYear(iso, now) + formatDate(iso);
}
export function formatDayY(day: string, now = new Date()): string {
  return formatDateY(`${day}T12:00:00+09:00`, now);
}
const withYear = (iso: string, now: Date) => {
  const year = todayKST(new Date(iso)).slice(0, 4);
  return year < todayKST(now).slice(0, 4) ? `${year}년 ` : "";
};

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }).format(
    new Date(iso),
  );
}

/** 방금 전 / 5분 전 / 3시간 전 / 어제 / 12월 1일 */
export function timeAgo(iso: string, now = new Date()): string {
  const diff = (now.getTime() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "방금 전";
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  if (diff < 172800) return "어제";
  return withYear(iso, now) + new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "long", day: "numeric" }).format(new Date(iso));
}

/** 최근 n일의 한국 날짜 목록(오래된 순)과 시작 시각 */
export function recentDays(n: number) {
  const now = Date.now();
  const days = Array.from({ length: n }, (_, i) => todayKST(new Date(now - (n - 1 - i) * 86400000)));
  return { days, since: new Date(`${days[0]}T00:00:00+09:00`).toISOString() };
}

/** ?m=YYYY-MM 값을 읽어요. 이상하거나 미래면 이번 달. */
export function parseMonth(m: string | string[] | undefined, cur = todayKST().slice(0, 7)): string {
  const v = typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : cur;
  return v > cur ? cur : v;
}

/** YYYY-MM에서 n달 이동 */
export function shiftMonth(month: string, n: number): string {
  const [y, mo] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** 그 달의 첫날·다음 달 첫날 (YYYY-MM-DD)과 한국 시간 기준 ISO 범위 */
export function monthRange(month: string) {
  const first = `${month}-01`;
  const next = `${shiftMonth(month, 1)}-01`;
  return {
    first,
    next,
    startISO: new Date(`${first}T00:00:00+09:00`).toISOString(),
    endISO: new Date(`${next}T00:00:00+09:00`).toISOString(),
  };
}

/** 2026-12 → 2026년 12월 */
export function formatMonth(month: string) {
  const [y, m] = month.split("-");
  return `${y}년 ${Number(m)}월`;
}

/** n일 전 시각 (ISO) */
export function daysAgoISO(n: number, now = Date.now()): string {
  return new Date(now - n * 86400000).toISOString();
}

/** n시간 전 시각 (ISO) */
export const hoursAgoISO = (n: number, now = Date.now()) => new Date(now - n * 3600000).toISOString();

/** 오후 3:05 */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

/** 12/9 */
export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "numeric", day: "numeric" }).format(new Date(iso)).replace(/\.\s?/g, "/").replace(/\/$/, "");
}
