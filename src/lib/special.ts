import { josa } from "@/lib/josa";
import { upcomingMilestones, type Milestone } from "@/lib/together";

/**
 * 생일, 기념일, 명절처럼 특별한 날. 홈 인사와 도트 캐릭터가 같이 써요. 날짜는 모두 한국 날짜(YYYY-MM-DD).
 * 날을 더하면 dot-draw.ts에 풍경과 손에 드는 것을, guide.ts에 설명을 같이 넣어 주세요.
 */

/** 그날만 나오는 풍경 */
export type SpecialScene =
  | "christmas" | "yearend" | "newyear" | "seollal" | "chuseok" | "valentine" | "white" | "easter" | "halloween" | "harvest" | "birthday" | "party";
/** 그날만 손에 드는 것 */
export type Hold = "pepero" | "choco" | "candy" | "egg" | "basket" | "bouquet";
/** 그날만 입거나 쓰는 것 */
export type Wear = "xmas" | "hanbok" | "halloween" | "cone";
/** 도트 캐릭터의 그날 모습. bow면 톡 눌렀을 때 폴짝 뛰는 대신 절해요. */
export type Outfit = { scene?: SpecialScene; wear?: Wear; hold?: Hold; bow?: boolean };

/** 홈에 보여 줄 오늘 */
export type Special = { emoji: string; greeting: string; line: string; mine: Outfit; partner: Outfit };

type Day = {
  /** 그해의 날짜 "MM-DD". 모르는 해면 undefined */
  on: (year: number) => string | undefined;
  /** 기념일 목록에 적을 이름. 전날(이브, 12월 31일)은 바로 다음 날이 목록에 있어서 넣지 않아요 */
  name?: string;
  emoji: string;
  /** 홈 맨 위 인사 */
  greeting: string;
  outfit: Outfit;
  /** 전날이라 하루 뒤를 세요 */
  eve?: boolean;
  /** 몇 번째인지 넣은 한마디 */
  line: (nth: string) => string;
  /** 아직 둘이 연결되지 않았거나 사귄 날을 안 넣었을 때 */
  plain: string;
};

const DAY = 86400000;
const every = (md: string) => () => md;
const md = (ms: number) => new Date(ms).toISOString().slice(5, 10);

/** 음력이라 해마다 바뀌는 날의 양력 날짜 (2015년부터 2040년까지. 지나면 이어서 적어야 해요) */
const table = (days: string) => {
  const list = days.split(" ");
  return (year: number): string | undefined => list[year - 2015];
};
const seollalOn = table(
  "02-19 02-08 01-28 02-16 02-05 01-25 02-12 02-01 01-22 02-10 01-29 02-17 02-07 01-27 02-13 02-03 01-23 02-11 01-31 02-19 02-08 01-28 02-15 02-04 01-24 02-12",
);
const chuseokOn = table(
  "09-27 09-15 10-04 09-24 09-13 10-01 09-21 09-10 09-29 09-17 10-06 09-25 09-15 10-03 09-22 09-12 10-01 09-19 09-08 09-27 09-16 10-04 09-24 09-13 10-02 09-21",
);

/** 부활절: 춘분 뒤 첫 보름달 다음 일요일 (그레고리력 계산식) */
function easterOn(y: number) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return md(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1));
}

/** 추수감사절: 한국 교회에서 지키는 11월 셋째 주일 */
const thanksgivingOn = (y: number) => md(Date.UTC(y, 10, 1 + ((7 - new Date(Date.UTC(y, 10, 1)).getUTCDay()) % 7) + 14));

const together = (name: string) => (nth: string) => `함께 보내는 ${nth} ${josa(name, "이에요/예요")}`;

const DAYS: Day[] = [
  { on: every("01-01"), name: "새해", emoji: "🌅", greeting: "새해 복 많이 받아요", outfit: { scene: "newyear" }, line: (n) => `함께 맞는 ${n} 새해예요`, plain: "올해도 좋은 일만 가득해요" },
  { on: seollalOn, name: "설날", emoji: "🪁", greeting: "즐거운 설날이에요", outfit: { scene: "seollal", wear: "hanbok", bow: true }, line: together("설날"), plain: "떡국 먹고 복 많이 받아요" },
  { on: every("02-14"), name: "발렌타인데이", emoji: "💝", greeting: "달콤한 발렌타인데이예요", outfit: { scene: "valentine", hold: "choco" }, line: together("발렌타인데이"), plain: "초콜릿처럼 달콤한 하루 보내요" },
  { on: every("03-14"), name: "화이트데이", emoji: "🍭", greeting: "달콤한 화이트데이예요", outfit: { scene: "white", hold: "candy" }, line: together("화이트데이"), plain: "사탕처럼 달콤한 하루 보내요" },
  { on: easterOn, name: "부활절", emoji: "🐣", greeting: "기쁜 부활절이에요", outfit: { scene: "easter", hold: "egg" }, line: (n) => `함께 맞는 ${n} 부활절이에요`, plain: "기쁨이 가득한 하루 보내요" },
  { on: chuseokOn, name: "추석", emoji: "🌕", greeting: "풍성한 한가위예요", outfit: { scene: "chuseok", wear: "hanbok" }, line: together("추석"), plain: "보름달 보며 소원 빌어요" },
  { on: every("10-31"), name: "할로윈", emoji: "🎃", greeting: "해피 할로윈", outfit: { scene: "halloween", wear: "halloween" }, line: together("할로윈"), plain: "사탕 안 주면 장난칠 거예요" },
  { on: every("11-11"), name: "빼빼로데이", emoji: "🍫", greeting: "오늘은 빼빼로데이예요", outfit: { hold: "pepero" }, line: together("빼빼로데이"), plain: "빼빼로 하나 나눠 먹어요" },
  { on: thanksgivingOn, name: "추수감사절", emoji: "🌾", greeting: "감사한 추수감사절이에요", outfit: { scene: "harvest", hold: "basket" }, line: together("추수감사절"), plain: "고마운 일을 하나씩 떠올려 봐요" },
  { on: every("12-24"), emoji: "🎄", greeting: "크리스마스이브예요", outfit: { scene: "christmas", wear: "xmas" }, eve: true, line: (n) => `내일은 함께 보내는 ${n} 크리스마스예요`, plain: "내일은 크리스마스예요" },
  { on: every("12-25"), name: "크리스마스", emoji: "🎄", greeting: "메리 크리스마스", outfit: { scene: "christmas", wear: "xmas" }, line: together("크리스마스"), plain: "따뜻한 크리스마스 보내요" },
  { on: every("12-31"), emoji: "🎆", greeting: "올해도 고마웠어요", outfit: { scene: "yearend" }, eve: true, line: (n) => `내일은 함께 맞는 ${n} 새해예요`, plain: "내일은 새해예요" },
];

const NTH = ["첫", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];

/** 사귄 날부터 세어 몇 번째인지. 셀 수 없으면 null */
function nthOf(d: Day, today: string, since: string | null): string | null {
  if (!since || since > today) return null;
  const from = Number(since.slice(0, 4));
  if (d.eve) {
    // 전날에는 내일을 세요
    const next = new Date(Date.parse(today) + DAY).toISOString().slice(0, 10);
    return ordinal(Number(next.slice(0, 4)) - from + (since.slice(5) <= next.slice(5) ? 1 : 0));
  }
  const first = d.on(from);
  // 사귄 해의 그날이 사귀기 전이면 다음 해부터 세요
  return first ? ordinal(Number(today.slice(0, 4)) - from + (since.slice(5) <= first ? 1 : 0)) : null;
}
const ordinal = (n: number) => (n <= NTH.length ? `${NTH[n - 1]} 번째` : `${n}번째`);

/** 저장할 수 있는 생일인지: "MM-DD" 또는 태어난 해까지 "YYYY-MM-DD" (없는 날짜와 오늘 뒤는 안 돼요) */
export function validBirthday(v: unknown, today: string): v is string {
  if (typeof v !== "string" || !/^(\d{4}-)?\d{2}-\d{2}$/.test(v)) return false;
  const full = v.length > 5 ? v : `2028-${v}`; // 해가 없으면 2월 29일도 되게
  const t = Date.parse(`${full}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== full) return false;
  return v.length === 5 || (v >= "1950-01-01" && v <= today);
}

/** 오늘로 만 몇 살인지. 태어난 해를 안 넣었으면 null */
const ageOn = (birthday: string | null | undefined, today: string) =>
  birthday && birthday.length > 5 ? Number(today.slice(0, 4)) - Number(birthday.slice(0, 4)) : null;

/** 그해에 생일을 축하하는 날 "MM-DD". 2월 29일생은 평년에 2월 28일에 축하해요. */
function birthdayIn(birthday: string, year: number) {
  const day = birthday.slice(-5);
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  return day === "02-29" && !leap ? "02-28" : day;
}

/** 생일("MM-DD"나 "YYYY-MM-DD")인지 */
export function isBirthday(birthday: string | null | undefined, today: string) {
  return !!birthday && birthdayIn(birthday, Number(today.slice(0, 4))) === today.slice(5);
}

type Couple = {
  /** 연결된 상대가 있을 때만 */
  partnerName: string | null;
  since: string | null;
  myBirthday?: string | null;
  partnerBirthday?: string | null;
};

/** 오늘이 특별한 날이면 홈에 보여 줄 것. 겹치면 생일, 100일 단위와 주년, 나머지 순서예요. */
export function specialFor(today: string, { partnerName, since, myBirthday, partnerBirthday }: Couple): Special | null {
  const mine = isBirthday(myBirthday, today);
  const theirs = !!partnerName && isBirthday(partnerBirthday, today);
  if (mine || theirs) {
    const age = ageOn(mine ? myBirthday : partnerBirthday, today);
    const cake = (star: boolean): Outfit => ({ scene: "birthday", wear: star ? "cone" : undefined });
    return {
      emoji: "🎂",
      greeting: mine ? "생일 축하해요" : `오늘은 ${partnerName} 생일이에요`,
      line: mine && theirs ? "둘이 생일이 같은 날이에요" : `${age ? `오늘로 만 ${age}살! ` : ""}${mine ? "오늘의 주인공이에요" : "축하 한마디 전해 볼까요?"}`,
      mine: cake(mine),
      partner: cake(theirs),
    };
  }
  if (partnerName && since && since < today) {
    const [next] = upcomingMilestones(since, today, 1);
    if (next?.dLeft === 0) {
      const outfit: Outfit = { scene: "party", hold: "bouquet" };
      return { emoji: "💐", greeting: `오늘은 우리 ${josa(next.label, "이에요/예요")}`, line: "함께해 줘서 고마워요", mine: outfit, partner: outfit };
    }
  }
  const d = DAYS.find((x) => x.on(Number(today.slice(0, 4))) === today.slice(5));
  if (!d) return null;
  const nth = partnerName ? nthOf(d, today, since) : null;
  return { emoji: d.emoji, greeting: d.greeting, line: nth ? d.line(nth) : d.plain, mine: d.outfit, partner: d.outfit };
}

export type SpecialDay = Milestone & { emoji: string; birthday?: boolean };

/** 다가오는 생일과 특별한 날. 저마다 가장 가까운 한 번씩(오늘 포함), 날짜순이고 같은 날이면 생일이 먼저예요. */
export function upcomingSpecialDays(today: string, { partnerName, myBirthday, partnerBirthday }: Omit<Couple, "since">): SpecialDay[] {
  const year = Number(today.slice(0, 4));
  const out: SpecialDay[] = [];
  const add = (label: string, emoji: string, on: Day["on"], birthday?: boolean) => {
    for (const y of [year, year + 1]) {
      const day = on(y);
      if (!day || `${y}-${day}` < today) continue;
      const date = `${y}-${day}`;
      out.push({ label, emoji, date, dLeft: Math.round((Date.parse(date) - Date.parse(today)) / DAY), birthday });
      return;
    }
  };
  if (myBirthday) add("내 생일", "🎂", (y) => birthdayIn(myBirthday, y), true);
  if (partnerName && partnerBirthday) add(`${partnerName} 생일`, "🎂", (y) => birthdayIn(partnerBirthday, y), true);
  for (const d of DAYS) if (d.name) add(d.name, d.emoji, d.on);
  return out.sort((a, b) => a.dLeft - b.dLeft);
}
