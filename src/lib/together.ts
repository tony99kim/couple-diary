/** 사귄 날 계산. 사귄 날 당일이 1일이에요. 날짜는 모두 한국 날짜(YYYY-MM-DD). */

const dayNum = (d: string) => {
  const [y, m, dd] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, dd) / 86400000;
};

const fromNum = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);

/** 사귄 지 며칠째인지 (당일 = 1일) */
export function daysTogether(since: string, today: string): number {
  return dayNum(today) - dayNum(since) + 1;
}

export type Milestone = { label: string; date: string; dLeft: number };

/** n주년 날짜 (2월 29일 시작이면 평년엔 2월 28일) */
function anniversary(since: string, years: number): string {
  const [y, m, d] = since.split("-").map(Number);
  const last = new Date(Date.UTC(y + years, m, 0)).getUTCDate();
  return `${y + years}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** 오늘 이후(오늘 포함) 가장 가까운 기념일들: 100일 단위와 n주년, 날짜순 */
export function upcomingMilestones(since: string, today: string, count = 2): Milestone[] {
  const t = dayNum(today);
  const s = dayNum(since);
  const n = t - s + 1;
  const out: Milestone[] = [];
  // 100일 단위 (오늘이 기념일이면 오늘 것도)
  const first100 = Math.max(100, Math.ceil(n / 100) * 100);
  for (let k = first100; out.length < count + 2; k += 100) {
    const date = fromNum(s + k - 1);
    out.push({ label: `${k.toLocaleString("ko-KR")}일`, date, dLeft: dayNum(date) - t });
  }
  // n주년
  for (let yrs = 1, found = 0; found < count; yrs++) {
    const date = anniversary(since, yrs);
    if (dayNum(date) < t) continue;
    out.push({ label: `${yrs}주년`, date, dLeft: dayNum(date) - t });
    found++;
  }
  return out.sort((a, b) => a.dLeft - b.dLeft).slice(0, count);
}

/** D-day 계산기처럼: 100일 단위와 n주년을 날짜순으로. 지난 것 past개 + 다가올 것 next개. */
export function milestoneList(since: string, today: string, past = 2, next = 6): Milestone[] {
  const t = dayNum(today);
  const s = dayNum(since);
  const all: Milestone[] = [];
  const limitDays = t - s + 1 + 365 * 3; // 앞으로 3년 안쪽이면 충분
  for (let k = 100; k <= limitDays; k += 100) {
    const date = fromNum(s + k - 1);
    all.push({ label: `${k.toLocaleString("ko-KR")}일`, date, dLeft: dayNum(date) - t });
  }
  for (let yrs = 1; dayNum(anniversary(since, yrs)) - s < limitDays; yrs++) {
    const date = anniversary(since, yrs);
    all.push({ label: `${yrs}주년`, date, dLeft: dayNum(date) - t });
  }
  all.sort((a, b) => a.dLeft - b.dLeft);
  const before = all.filter((m) => m.dLeft < 0).slice(-past);
  const after = all.filter((m) => m.dLeft >= 0).slice(0, next);
  return [...before, ...after];
}

/** 1월 3일 (토) */
export function shortDay(day: string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}
