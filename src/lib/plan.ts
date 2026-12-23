/** 데이트·여행 일정표: 글로 적은 일정을 나누고, 다시 글로 만들고, 고친 것을 합치는 규칙 */

export type PlanItem = {
  id: string;
  /** 1일차부터 */
  day: number;
  /** "A안"/"B안"처럼 갈리는 일정이면 그 글자 */
  option: string | null;
  /** "HH:MM". 시간을 안 적었으면 null */
  start: string | null;
  end: string | null;
  title: string;
  /** 후보 장소들과 그중 정한 곳 */
  picks: string[];
  picked: string | null;
  memo: string;
  /** 영화 예매처럼 앞 일정이 밀려도 바뀌면 안 되는 시간 */
  fixed: boolean;
};

export type Plan = {
  id: string;
  title: string;
  start_on: string | null;
  days: number;
  wish_id: string | null;
  items: PlanItem[];
  updated_at: string;
};

export const PLAN_MAX = { title: 60, text: 30000, items: 200, days: 14, item: 100, memo: 300, picks: 10, pick: 50 } as const;
/** 갈리는 안의 이름. A안부터 필요한 만큼 늘려요. */
export const OPTIONS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/** 이미 있는 안들 다음 글자 (A, B가 있으면 C) */
export const nextOption = (used: (string | null)[]) => OPTIONS[Math.max(-1, ...used.map((o) => (o ? OPTIONS.indexOf(o) : -1))) + 1] ?? null;

export const newItemId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12);

/** 1 → 당일, 2 → 1박 2일 */
export const daysLabel = (days: number) => (days <= 1 ? "당일" : `${days - 1}박 ${days}일`);

/** 시작 날짜에서 n일차의 날짜 (YYYY-MM-DD) */
export function dayDate(startOn: string, day: number): string {
  const d = new Date(`${startOn}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + day - 1);
  return d.toISOString().slice(0, 10);
}

/** n일차의 날짜를 "12월 26일 (토)"로. 서버와 휴대폰이 똑같이 그리게 직접 만들어요. */
export function dayLabel(startOn: string, day = 1): string {
  const d = new Date(`${dayDate(startOn, day)}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${"일월화수목금토"[d.getUTCDay()]})`;
}

export const isDate = (s: unknown): s is string =>
  typeof s === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

// ── 시간 ──────────────────────────────────────────
const isTime = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** 순서를 정할 때 새벽 5시 전은 그날 밤에 이어진 시간으로 봐요 */
const order = (t: string) => minutes(t) + (minutes(t) < 300 ? 1440 : 0);

const TIME = String.raw`(오전|오후|아침|낮|저녁|밤|새벽)?\s*(?:(\d{1,2}):(\d{2})|(\d{1,2})시(?!간)(?:\s*(\d{1,2})분|\s*(반))?)`;
const RANGE = new RegExp(String.raw`^${TIME}(?:\s*(?:[~∼〜～–—-]|부터)\s*(?:${TIME}(?:\s*까지)?)?)?(?=$|[\s:.,)|·])\s*[:.,)|·]?\s*(.*)$`);

// "점심 12시", "맛있는 저녁 18:00 (가게1 / 가게2)"처럼 시간을 뒤에 적은 줄
const LAST = new RegExp(String.raw`^(.*?\S)??\s*${TIME}(?:\s*[~∼〜～–—-]\s*${TIME})?(?:\s*(?:부터|까지|쯤|에))?\s*((?:\([^()]*\)\s*)*)$`);
/** 시간 앞에 있으면 할 일 이름이기도 한 말 */
const MEAL = /^(아침|저녁)$/;

/** 한 줄에서 시간을 찾고, 나머지를 할 일로 돌려줘요. 시간은 앞에 있어도 뒤에 있어도 돼요. */
function splitTime(raw: string): { start: string | null; end: string | null; rest: string } {
  // "6-8시"는 "6시-8시"로
  const line = raw.replace(/(^|\s)(\d{1,2})\s*([~∼〜～–—-])\s*(\d{1,2}시(?!간))/, "$1$2시$3$4");
  const none = { start: null, end: null, rest: raw };
  const read = (g: (string | undefined)[], rest: string) => {
    // "6시 저녁"은 아침 6시가 아니라 저녁 6시
    const at = !g[0] && g[3] && Number(g[3]) >= 5 && Number(g[3]) < 12 && /(^|\s)(저녁|밤)/.test(rest) ? ["오후", ...g.slice(1, 6)] : g.slice(0, 6);
    const start = readTime(at, null);
    if (!start) return null;
    return { start, end: g[7] || g[9] ? readTime(g.slice(6, 12), start) : null };
  };
  const t = line.match(RANGE);
  if (t) {
    const rest = t[13].trim();
    const time = read(t.slice(1, 13), rest);
    if (!time) return none;
    // "저녁 18:00"의 저녁은 할 일
    const name = t[1] && MEAL.test(t[1]) && (!rest || rest.startsWith("(")) ? `${t[1]} ${rest}`.trim() : rest;
    return { ...time, rest: name };
  }
  const l = line.match(LAST);
  if (!l) return none;
  const rest = [l[1], l[2] && MEAL.test(l[2]) ? l[2] : "", l[14]].filter(Boolean).join(" ").trim();
  const time = read(l.slice(2, 14), rest);
  return time && l[1] ? { ...time, rest } : none;
}

function readTime(g: (string | undefined)[], from: string | null): string | null {
  const [half, h1, m1, h2, m2, ban] = g;
  let h = Number(h1 ?? h2);
  const m = ban ? 30 : Number(m1 ?? m2 ?? 0);
  if (h === 24) h = 0;
  if (h > 23 || m > 59) return null;
  if (half === "오전" || half === "새벽" || half === "아침") h = h === 12 ? 0 : h;
  else if (half) h = h < 12 && !(half === "밤" && h < 5) ? h + 12 : half === "밤" && h === 12 ? 0 : h;
  // "1시"처럼 오전·오후 없이 적은 이른 시간은 낮으로 읽어요
  else if (h2 && h >= 1 && h <= 5) h += 12;
  // "오후 6시 ~ 8시"의 8시는 저녁
  if (!half && from && h < 12 && h * 60 + m < minutes(from) && (h + 12) * 60 + m > minutes(from) && h2) h += 12;
  return toTime(h * 60 + m);
}

// ── 글 → 일정 ──────────────────────────────────────
const DAY_WORDS: Record<string, number> = { 첫: 1, 둘: 2, 셋: 3, 넷: 4 };
const WEEKDAY_ONLY = /^[\s():\-–~,.·/\d월일]*([월화수목금토일](요일)?)?[\s()]*$/;

function readDay(line: string): { day: number; rest: string } | null {
  const s = line.replace(/^[\s[\](<#■◆▶*-]+/, "");
  const m = s.match(/^(\d{1,2})\s*일\s*차/) ?? s.match(/^day\s*\.?\s*(\d{1,2})(?!\d)/i) ?? s.match(/^([첫둘셋넷])째\s*날/);
  if (!m) return null;
  const day = DAY_WORDS[m[1]] ?? Number(m[1]);
  if (day < 1 || day > PLAN_MAX.days) return null;
  const rest = s.slice(m[0].length).replace(/^[\s\])>:.\-–]+/, "").trim();
  return { day, rest: WEEKDAY_ONLY.test(rest) ? "" : rest };
}

/** "12월 24일 (수)", "12/24"처럼 날짜만 적은 줄. 하루의 시작으로 읽어요. */
function readDate(line: string): { month: number; date: number } | null {
  const m = line.match(/^[[(<#■◆▶*\-\s]*(?:(\d{1,2})\s*월\s*(\d{1,2})\s*일|(\d{1,2})\s*[/.]\s*(\d{1,2})\.?)\s*(?:[(,]?\s*[월화수목금토일](?:요일)?\s*\)?)?[\]>:\s]*$/);
  if (!m) return null;
  const [month, date] = [Number(m[1] ?? m[3]), Number(m[2] ?? m[4])];
  return month >= 1 && month <= 12 && date >= 1 && date <= new Date(Date.UTC(2024, month, 0)).getUTCDate() ? { month, date } : null;
}

/** 글에 적힌 첫날(월·일)을 다가오는 날짜로. 두 달 안쪽으로 지난 날이면 올해로 봐요. */
export function guessDate(d: { month: number; date: number } | null, now = new Date()): string {
  if (!d) return "";
  const year = now.getFullYear();
  const make = (y: number) => `${y}-${String(d.month).padStart(2, "0")}-${String(d.date).padStart(2, "0")}`;
  const far = now.getTime() - 60 * 86400000;
  const found = [year - 1, year, year + 1].map(make).find((s) => isDate(s) && Date.parse(s) >= far);
  return found ?? "";
}

function readOption(line: string): { option: string; rest: string } | null {
  const m = line.match(/^[[(]?\s*(?:([A-Za-z]|[1-9])\s*안(?![가-힣])|(?:플랜|plan)\s*([A-Za-z])(?![a-z]))\s*[\])]?\s*[:.)\-–]?\s*/i);
  // "1안", "2안"도 A안, B안으로
  const letter = m && (m[1] ?? m[2]).toUpperCase();
  return letter ? { option: OPTIONS[Number(letter) - 1] ?? letter, rest: line.slice(m[0].length).trim() } : null;
}

export type ParsedPlan = {
  items: PlanItem[];
  days: number;
  /** 너무 길어서 뒤가 잘렸는지. 이때는 저장하지 않아야 글을 잃어버리지 않아요. */
  over: boolean;
  /** "12월 24일"로 날을 나눈 글이면 1일차의 날짜 */
  first: { month: number; date: number } | null;
};

/**
 * 글을 한 줄씩 읽어서 일정으로 나눠요. 시간이 없는 줄도 그대로 일정이 돼요.
 * dates면 "12월 24일" 줄로도 날을 나눠요. 첫날 날짜를 받아 쓰는 만드는 화면에서만 켜요 (아니면 날짜가 사라져요).
 */
export function parsePlan(raw: string, { dates = false } = {}): ParsedPlan {
  let first: ParsedPlan["first"] = null;
  let numbered = false; // "1일차"로 나눈 글
  const items: PlanItem[] = [];
  let day = 1;
  let days = 1;
  let option: string | null = null; // "A안"만 따로 적은 줄 아래의 일정들
  let used = false;
  let over = raw.length > PLAN_MAX.text;
  for (const full of raw.slice(0, PLAN_MAX.text).split(/\r?\n/)) {
    let line = full.replace(/\s+/g, " ").trim();
    if (!line) {
      if (used) option = null;
      continue;
    }
    const d = readDay(line);
    const at = dates && !numbered && !d ? readDate(line) : null;
    if (at && (first || items.length === 0)) {
      first ??= at;
      // 12월 31일 다음 1월 1일은 이듬해
      const ms = (x: typeof at, y: number) => Date.UTC(y, x.month - 1, x.date);
      const next = Math.round((ms(at, at.month < first.month ? 2025 : 2024) - ms(first, 2024)) / 86400000) + 1;
      if (next >= day && next <= PLAN_MAX.days) {
        day = next;
        days = Math.max(days, day);
        option = null;
        continue;
      }
    }
    if (d) {
      numbered = true;
      day = d.day;
      days = Math.max(days, day);
      option = null;
      line = d.rest;
      if (!line) continue;
    }
    line = line.replace(/^[-•*·▪✔✅☐□]\s*(?=\S)/u, "").trim();
    let own = option;
    const o = readOption(line);
    if (o) {
      if (!o.rest) {
        option = o.option;
        used = false;
        continue;
      }
      own = o.option;
      line = o.rest;
    }
    // 링크만 있는 줄은 바로 위 일정의 메모로
    const prev = items[items.length - 1];
    if (/^https?:\/\/\S+$/i.test(line) && prev && prev.day === day && `${prev.memo} ${line}`.length <= PLAN_MAX.memo) {
      prev.memo = `${prev.memo} ${line}`.trim();
      continue;
    }
    if (items.length >= PLAN_MAX.items) {
      over = true;
      break;
    }
    const { start, end, rest } = splitTime(line);
    line = rest;
    const picks: string[] = [];
    const memos: string[] = [];
    let title = line
      .replace(/\(([^()]*)\)/g, (_, inner: string) => {
        const parts = inner.split("/").map((p) => p.trim()).filter(Boolean);
        if (parts.length > 1 && !picks.length && parts.length <= PLAN_MAX.picks && !/https?:/i.test(inner) && parts.every((p) => p.length <= PLAN_MAX.pick)) picks.push(...new Set(parts));
        else if (inner.trim()) memos.push(inner.trim());
        return " ";
      })
      .replace(/\s+/g, " ")
      .trim();
    let memo = memos.join(", ");
    // 괄호만 있던 줄
    if (!title) {
      title = picks.length ? "장소 고르기" : memo || "일정";
      if (!picks.length) memo = "";
    }
    // 아주 긴 줄은 넘치는 만큼 메모로 옮겨서 잃어버리지 않게
    if (title.length > PLAN_MAX.item) {
      memo = `${title.slice(PLAN_MAX.item)} ${memo}`.trim();
      title = title.slice(0, PLAN_MAX.item);
    }
    if (own) used = true;
    items.push({ id: newItemId(), day, option: own, start, end, title, picks, picked: null, memo: memo.slice(0, PLAN_MAX.memo), fixed: false });
  }
  return { items, days, over, first };
}

/**
 * 적는 칸의 "A안·B안" 버튼. 커서가 갈림 묶음 안에 있으면 다음 안을 하나 더, 아니면 A안과 B안을 새로 넣어요.
 * 바뀐 글과 커서를 둘 곳을 돌려줘요.
 */
export function addOption(text: string, caret: number): { option: string | null; text: string; caret: number } {
  const lines = text.split("\n");
  let at = text.slice(0, caret).split("\n").length - 1;
  const optionOf = (i: number) => (lines[i] === undefined ? null : readOption(lines[i].trim())?.option ?? null);
  const filled = (i: number) => !!lines[i]?.trim();
  // 커서가 든 문단에서, 커서 위로 가장 가까운 "X안" 줄이 있으면 그 묶음
  let head = at;
  while (head > 0 && filled(head) && !optionOf(head) && filled(head - 1)) head--;
  const alone = (i: number) => /안\s*$/.test(lines[i]); // "A안"만 적고 아래에 이어 적은 모양
  let option: string | null = null;
  if (optionOf(head) && (head === at || alone(head))) {
    let [from, to] = [head, at];
    while (from > 0 && filled(from - 1)) from--;
    const inRun = (i: number) => filled(i) && (!!optionOf(i) || alone(head));
    while (inRun(to + 1)) to++;
    if (!alone(head)) for (from = head; from > 0 && optionOf(from - 1); ) from--;
    option = nextOption(lines.slice(from, to + 1).map((_, i) => optionOf(from + i)));
    if (!option) return { option, text, caret };
    at = to;
  }
  const add = option ? [`${option}안 `] : ["A안 ", "B안 "];
  // 빈 줄에서 누르면 그 줄을 쓰고, 아니면 그 줄 아래에
  const start = filled(at) ? at + 1 : at;
  lines.splice(start, filled(at) ? 0 : 1, ...add);
  return { option, text: lines.join("\n"), caret: lines.slice(0, start + 1).join("\n").length };
}

// ── 일정 → 글 ──────────────────────────────────────
function itemLine(i: PlanItem): string {
  const time = i.start ? (i.end ? `${i.start} ~ ${i.end}` : i.start) : "";
  return [i.option && `${i.option}안`, time, i.title, i.picks.length > 0 && `(${i.picks.join(" / ")})`, i.memo && `(${i.memo})`].filter(Boolean).join(" ");
}

export function planToText(items: PlanItem[], days: number): string {
  if (items.length === 0) return "";
  return Array.from({ length: days }, (_, d) => {
    const lines = items.filter((i) => i.day === d + 1).map(itemLine);
    return [...(days > 1 ? [`${d + 1}일차`] : []), ...lines].join("\n");
  }).join("\n\n");
}

/** 글로 고친 결과를 원래 일정과 맞춰요. 그대로 둔 줄은 똑같은 일정으로, 조금 고친 줄은 정한 장소를 이어받게. */
export function reparsePlan(raw: string, before: PlanItem[], opts?: { dates?: boolean }): ParsedPlan {
  const { items, days, over, first } = parsePlan(raw, opts);
  const left = new Set(before);
  const take = (test: (o: PlanItem) => boolean) => {
    for (const o of left) if (test(o)) return left.delete(o), o;
    return null;
  };
  // 메모에 괄호나 "/"가 들어 있어도 그대로 둔 줄은 그대로이게, 원래 줄을 다시 읽은 모양끼리 비교해요
  const shape = (i: PlanItem) => JSON.stringify([i.option, i.start, i.end, i.title, i.picks, i.memo]);
  const shapes = new Map(before.map((o) => [o, shape(parsePlan(itemLine(o)).items[0] ?? o)]));
  const found = items.map((n) => take((o) => o.day === n.day && shapes.get(o) === shape(n)));
  items.forEach((n, i) => (found[i] ??= take((o) => shapes.get(o) === shape(n))));
  const same = new Set(items.filter((_, i) => found[i]));
  items.forEach((n, i) => (found[i] ??= take((o) => o.title === n.title && o.option === n.option)));
  items.forEach((n, i) => (found[i] ??= take((o) => !!o.start && o.start === n.start && o.day === n.day && o.option === n.option)));
  return {
    days,
    over,
    first,
    items: items.map((n, i) => {
      const o = found[i];
      if (!o) return n;
      if (same.has(n)) return { ...o, day: n.day };
      return { ...n, id: o.id, fixed: o.fixed && !!n.start, picked: o.picked && n.picks.includes(o.picked) ? o.picked : null };
    }),
  };
}

// ── 보여 주기 ──────────────────────────────────────
export type PlanBlock = { common: PlanItem[] } | { options: { option: string; items: PlanItem[] }[] };

/** 하루 일정을 "함께 하는 일정"과 "A안/B안으로 갈리는 일정" 묶음으로 */
export function dayBlocks(items: PlanItem[]): PlanBlock[] {
  const blocks: PlanBlock[] = [];
  for (const i of items) {
    let last = blocks[blocks.length - 1];
    if (!i.option) {
      if (!last || !("common" in last)) blocks.push((last = { common: [] }));
      last.common.push(i);
    } else {
      if (!last || !("options" in last)) blocks.push((last = { options: [] }));
      const group = last.options.find((g) => g.option === i.option);
      if (group) group.items.push(i);
      else last.options.push({ option: i.option, items: [i] });
    }
  }
  for (const b of blocks) if ("options" in b) b.options.sort((a, z) => a.option.localeCompare(z.option));
  return blocks;
}

// ── 고치기 ─────────────────────────────────────────
/** 하루 안에서 이어져 있는 갈림 묶음(A안, B안, C안…)들 */
function optionRuns(day: PlanItem[]): PlanItem[][] {
  const runs: PlanItem[][] = [];
  day.forEach((o, i) => {
    if (!o.option) return;
    if (i > 0 && day[i - 1].option) runs[runs.length - 1].push(o);
    else runs.push([o]);
  });
  return runs;
}

/**
 * 시간에 맞는 자리에 넣어요. 시간이 없으면 그날 맨 뒤.
 * 갈리는 일정은 near가 있는 묶음(없으면 시간이 맞는 묶음)에 들어가요.
 */
export function insertItem(items: PlanItem[], item: PlanItem, near?: string): PlanItem[] {
  const later = (o: PlanItem) => !!item.start && !!o.start && order(o.start) > order(item.start);
  const put = (at: number) => items.toSpliced(at, 0, item);
  const day = items.filter((o) => o.day === item.day);
  if (day.length === 0) {
    const at = items.findIndex((o) => o.day > item.day);
    return at < 0 ? [...items, item] : put(at);
  }
  const runs = optionRuns(day);
  if (item.option) {
    // 이미 시작한 마지막 묶음. 그 뒤에 함께 하는 일정이 먼저 있으면 그 묶음은 아니에요.
    const fits = (run: PlanItem[]) => !later(run[0]) && !day.slice(day.indexOf(run[run.length - 1]) + 1).some((o) => item.start && o.start && !later(o));
    const run = runs.find((r) => r.some((o) => o.id === near)) ?? runs.findLast(fits);
    if (run) {
      const same = run.filter((o) => o.option === item.option);
      const before = same.find(later);
      if (before) return put(items.indexOf(before));
      // 글로 볼 때도 A안, B안, C안 순서이게
      const after = same.at(-1) ?? run.findLast((o) => o.option! < item.option!);
      return put(after ? items.indexOf(after) + 1 : items.indexOf(run[0]));
    }
  }
  // 묶음 한가운데로 들어가지 않게, 묶음은 첫 일정의 시간만 봐요
  const before = day.find((o) => later(o) && !runs.some((r) => r.indexOf(o) > 0));
  return put(before ? items.indexOf(before) : items.indexOf(day[day.length - 1]) + 1);
}

/** 이 일정이 늦어지거나 빨라지면 같이 움직일 뒤 일정들 (같은 날, 같은 안). 시간을 고정한 일정부터는 그대로 둬요. */
export function followers(items: PlanItem[], id: string): PlanItem[] {
  const at = items.findIndex((o) => o.id === id);
  const me = items[at];
  if (!me) return [];
  const rest = items.slice(at + 1).filter((o) => o.day === me.day && o.start && (!me.option || !o.option || o.option === me.option));
  const list: PlanItem[] = [];
  const stopped = new Set<string | null>(); // 고정한 일정을 만난 안
  for (const o of rest) {
    if (stopped.has(null) || stopped.has(o.option)) continue;
    // 한 안에만 고정한 일정이 있어도, 안이 갈린 뒤 다시 함께 하는 일정은 그대로 둬요
    if (!o.option && stopped.size > 0) break;
    if (o.fixed) stopped.add(o.option);
    else list.push(o);
  }
  return list;
}

/** 끝나는 시간(없으면 시작 시간)이 몇 분 바뀌었는지 */
export function delayOf(before: PlanItem, after: PlanItem): number {
  const a = before.end ?? before.start;
  const b = after.end ?? after.start;
  if (!a || !b || !!before.end !== !!after.end) return 0;
  const d = minutes(b) - minutes(a);
  return d > 720 ? d - 1440 : d < -720 ? d + 1440 : d;
}

export const shiftTime = (t: string | null, by: number) => (t ? toTime(minutes(t) + by) : null);

export function replaceItem(items: PlanItem[], next: PlanItem, shift: number): PlanItem[] {
  const prev = items.find((o) => o.id === next.id);
  if (!prev) return items;
  const move = new Set(shift ? followers(items, next.id).map((o) => o.id) : []);
  const list = items.map((o) => (o.id === next.id ? next : move.has(o.id) ? { ...o, start: shiftTime(o.start, shift), end: shiftTime(o.end, shift) } : o));
  const stays = prev.day === next.day && prev.option === next.option && (prev.start === next.start || !next.start);
  if (stays) return list;
  // 시간만 바꾼 갈림 일정은 원래 묶음에 그대로 있게
  const run = prev.day === next.day && prev.option && next.option ? optionRuns(items.filter((o) => o.day === prev.day)).find((r) => r.includes(prev)) : undefined;
  return insertItem(list.filter((o) => o.id !== next.id), next, run?.find((o) => o.id !== next.id)?.id);
}

/** 두 시간의 차이(분). 자정을 넘어도 가까운 쪽으로 봐요. */
const gap = (from: string, to: string) => {
  const d = minutes(to) - minutes(from);
  return d > 720 ? d - 1440 : d < -720 ? d + 1440 : d;
};

/** 걸리는 시간(분). 시작이나 끝을 안 적었으면 null */
export const durationOf = (i: PlanItem) => (i.start && i.end ? (minutes(i.end) - minutes(i.start) + 1440) % 1440 : null);

export const durationLabel = (min: number) => [min >= 60 && `${Math.floor(min / 60)}시간`, min % 60 > 0 && `${min % 60}분`].filter(Boolean).join(" ") || "0분";

/** 앞 일정이 끝나기 전에 시작하면 몇 분 겹치는지 */
export const overlapOf = (prev: PlanItem | undefined, item: PlanItem) => (prev?.end && item.start ? Math.max(0, gap(item.start, prev.end)) : 0);

/**
 * 끌어서 순서 바꾸기. group은 한 묶음에 보이는 일정들의 id.
 * 바뀐 구간의 시간을 새 순서대로 다시 맞춰요 (걸리는 시간과 사이 시간은 그대로라 그 뒤 일정은 안 바뀌어요).
 * 시간을 고정한 일정을 건너가야 하면 null.
 */
export function reorderItems(items: PlanItem[], group: string[], id: string, overId: string): PlanItem[] | null {
  const [from, to] = [group.indexOf(id), group.indexOf(overId)];
  const by = new Map(items.map((i) => [i.id, i]));
  if (from < 0 || to < 0 || from === to || group.some((g) => !by.has(g))) return items;
  const order = group.filter((g) => g !== id).toSpliced(to, 0, id);
  const [lo, hi] = [Math.min(from, to), Math.max(from, to) + 1];
  const timed = (ids: string[]) => ids.slice(lo, hi).map((g) => by.get(g)!).filter((i) => i.start);
  const before = timed(group);
  if (before.some((i) => i.fixed)) return null;
  let at = before[0]?.start ?? null;
  timed(order).forEach((i, k) => {
    const start = at!;
    const end = shiftTime(i.end && start, durationOf(i) ?? 0);
    by.set(i.id, { ...i, start, end });
    const [slot, next] = [before[k], before[k + 1]];
    if (next) at = shiftTime(end ?? start, gap(slot.end ?? slot.start!, next.start!));
  });
  let k = 0;
  const inGroup = new Set(group);
  return items.map((i) => (inGroup.has(i.id) ? by.get(order[k++])! : by.get(i.id)!));
}

/** 여러 개를 적은 순서 그대로 그날 맨 뒤에 */
export function appendItems(items: PlanItem[], added: PlanItem[]): PlanItem[] {
  let list = items;
  for (const item of added) {
    const at = list.findLastIndex((o) => o.day <= item.day);
    list = list.toSpliced(at + 1, 0, item);
  }
  return list;
}

/** 시간을 안 적은 일정도 옮길 수 있게, 같은 날·같은 안에서 바로 앞뒤와 자리를 바꿔요 */
export function moveItem(items: PlanItem[], id: string, by: -1 | 1): PlanItem[] {
  const at = items.findIndex((o) => o.id === id);
  const me = items[at];
  if (!me) return items;
  for (let i = at + by; i >= 0 && i < items.length; i += by) {
    const o = items[i];
    if (o.day !== me.day) return items;
    if (o.option === me.option) {
      const list = [...items];
      [list[at], list[i]] = [o, me];
      return list;
    }
  }
  return items;
}

// ── 저장 ──────────────────────────────────────────
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\s\0]+/g, " ").trim().slice(0, max).toWellFormed() : "");

/** 화면이나 DB에서 온 목록을 안전한 모양으로 */
export function cleanItems(raw: unknown): PlanItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: PlanItem[] = [];
  for (const r of raw.slice(0, PLAN_MAX.items) as Record<string, unknown>[]) {
    if (!r || typeof r !== "object") continue;
    const id = String(r.id ?? "");
    const title = str(r.title, PLAN_MAX.item);
    if (!/^[a-z0-9]{6,20}$/.test(id) || seen.has(id) || !title) continue;
    seen.add(id);
    const picks = [...new Set((Array.isArray(r.picks) ? r.picks : []).map((p) => str(p, PLAN_MAX.pick)).filter(Boolean))].slice(0, PLAN_MAX.picks);
    const start = isTime(r.start) ? r.start : null;
    items.push({
      id,
      day: Number.isInteger(r.day) && Number(r.day) >= 1 && Number(r.day) <= PLAN_MAX.days ? Number(r.day) : 1,
      option: OPTIONS.includes(r.option as string) ? (r.option as string) : null,
      start,
      end: start && isTime(r.end) ? r.end : null,
      title,
      picks,
      picked: typeof r.picked === "string" && picks.includes(r.picked) ? r.picked : null,
      memo: str(r.memo, PLAN_MAX.memo),
      fixed: !!start && r.fixed === true,
    });
  }
  return items;
}

const key = (i: PlanItem | undefined) =>
  i ? JSON.stringify([i.day, i.option, i.start, i.end, i.title, i.picks, i.picked, i.memo, i.fixed]) : "";

/**
 * 둘이 동시에 고쳐도 서로 지우지 않게: 내가 본 목록(base)에서 내가 바꾼 것(next)만 지금 목록(now)에 얹어요.
 * 같은 일정을 둘이 다르게 고쳤으면 null (덮어쓰지 않고 알려 줘요).
 */
export function mergeItems(base: PlanItem[], next: PlanItem[], now: PlanItem[]): PlanItem[] | null {
  const ids = (l: PlanItem[]) => l.map((i) => i.id).join();
  const by = (l: PlanItem[]) => new Map(l.map((i) => [i.id, i]));
  const [b, n, c] = [by(base), by(next), by(now)];
  const result = new Map(c);
  for (const id of new Set([...b.keys(), ...n.keys()])) {
    const mine = n.get(id);
    if (key(b.get(id)) === key(mine)) continue; // 내가 안 건드린 일정
    if (key(c.get(id)) !== key(b.get(id)) && key(c.get(id)) !== key(mine)) return null;
    if (mine) result.set(id, mine);
    else result.delete(id);
  }
  if (ids(now) === ids(base)) return next.map((i) => result.get(i.id)!);
  // 그 사이 상대가 넣거나 지우거나 옮겼으면 지금 순서를 지키고, 내가 새로 넣은 것만 앞 일정 뒤에 끼워요
  const kept = (l: PlanItem[]) => ids(l.filter((i) => b.has(i.id) && n.has(i.id)));
  if (kept(base) !== kept(next) && kept(base) !== kept(now)) return null;
  const lead = kept(base) !== kept(next) ? next : now;
  const other = lead === next ? now : next;
  const list = lead.filter((i) => result.has(i.id)).map((i) => i.id);
  other.forEach((i, at) => {
    if (!result.has(i.id) || list.includes(i.id)) return;
    let p = at - 1;
    while (p >= 0 && !list.includes(other[p].id)) p--;
    list.splice(p < 0 ? 0 : list.indexOf(other[p].id) + 1, 0, i.id);
  });
  return list.map((id) => result.get(id)!);
}

/** 목록에 보여 줄 짧은 루트: "점심 → CGV 명동 → 카페" */
export function planRoute(items: PlanItem[]): string {
  return items
    .filter((i) => !i.option || i.option === "A")
    .slice(0, 6)
    .map((i) => i.picked ?? i.title)
    .join(" → ");
}
