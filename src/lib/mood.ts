import { todayKST } from "@/lib/time";

/** 마음 기능에 쓰는 목록과 규칙 (서버·브라우저 둘 다 써요) */

export const MOODS = [
  ["😊", "좋아"], ["🥰", "설레"], ["😆", "신나"], ["😌", "평온"],
  ["😴", "졸려"], ["🥱", "피곤"], ["😢", "슬퍼"], ["😤", "화나"],
  ["🤒", "아파"], ["😵‍💫", "정신없어"], ["🍚", "배고파"], ["🔥", "열일 중"],
] as const;

/** "이거 필요해" 칩. badge는 카드에, push는 알림 제목에, care는 챙겨줄 때 상대에게 가는 말이에요. */
export const NEEDS = [
  { key: "comfort", emoji: "🫂", label: "위로", badge: "위로가 필요해", push: "지금 위로가 필요해요", care: "괜찮아, 내가 옆에 있을게" },
  { key: "cheer", emoji: "📣", label: "응원", badge: "응원이 필요해", push: "지금 응원이 필요해요", care: "힘내! 늘 응원하고 있어" },
  { key: "praise", emoji: "👏", label: "칭찬", badge: "칭찬이 필요해", push: "지금 칭찬이 필요해요", care: "오늘도 정말 잘했어, 최고야" },
  { key: "alone", emoji: "🌙", label: "혼자 있고 싶어", badge: "혼자 있고 싶어", push: "잠깐 혼자 있고 싶대요", care: "천천히 쉬어, 기다릴게" },
  { key: "call", emoji: "📞", label: "전화해 줘", badge: "전화해 줘", push: "전화해 달래요", care: "지금 전화할게" },
  { key: "food", emoji: "🍰", label: "맛있는 거", badge: "맛있는 거 먹고 싶어", push: "맛있는 게 먹고 싶대요", care: "맛있는 거 사 줄게" },
] as const;
/** "챙겨줬어" 버튼 말: 혼자 있고 싶다고만 했으면 기다려 주는 말로 */
export function careWords(needs: readonly { key: string }[]) {
  const waitOnly = needs.length > 0 && needs.every((n) => n.key === "alone");
  return waitOnly
    ? { button: "알겠어, 기다릴게", done: "기다릴게요", push: "기다린대요" }
    : { button: "챙겨줬어", done: "챙겨줬어요", push: "챙겨줬어요" };
}
export type NeedKey = (typeof NEEDS)[number]["key"];
export const findNeed = (key: string | null | undefined) => NEEDS.find((n) => n.key === key) ?? null;
/** "comfort,call" → 고른 순서가 아니라 칩 순서대로, 중복 없이 */
export const parseNeeds = (v: string | null | undefined) => {
  const keys = new Set((v ?? "").split(","));
  return NEEDS.filter((n) => keys.has(n.key));
};

/** 상대 마음 카드에 보내는 반응 */
export const REACTS = [
  { key: "hug", emoji: "🤗", label: "안아주기", push: "꼭 안아줬어요" },
  { key: "love", emoji: "💕", label: "사랑해", push: "사랑한대요" },
  { key: "fighting", emoji: "💪", label: "화이팅", push: "화이팅을 보냈어요" },
  { key: "kiss", emoji: "😘", label: "뽀뽀", push: "뽀뽀를 보냈어요" },
] as const;
export const findReact = (key: string | null | undefined) => REACTS.find((r) => r.key === key) ?? null;

/** 잠깐인 상태(졸려, 배고파…)는 3시간, 나머지는 8시간 지나면 흐리게 보여요. */
const SHORT = new Set(["😴", "🥱", "🍚", "🔥", "😵‍💫"]);
export function isStale(emoji: string | null | undefined, updatedAt: string | null | undefined, now = Date.now()) {
  if (!updatedAt) return false;
  const hours = (now - new Date(updatedAt).getTime()) / 3600000;
  return hours >= (emoji && SHORT.has(emoji) ? 3 : 8);
}

/** 날짜가 바뀌었으면 "어제 마음", 그보다 오래면 "12월 10일 마음" */
export function pastDayLabel(updatedAt: string | null | undefined, now = new Date()): string | null {
  if (!updatedAt) return null;
  const day = todayKST(new Date(updatedAt));
  if (day >= todayKST(now)) return null;
  if (day === todayKST(new Date(now.getTime() - 86400000))) return "어제 마음";
  return `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일 마음`;
}

/** "이거 필요해"는 6시간 지나면 내려가요 (마음을 새로 쓰면 바로 바뀌어요). */
export function needActive(updatedAt: string | null | undefined, now = Date.now()) {
  return !!updatedAt && now - new Date(updatedAt).getTime() < 6 * 3600000;
}

/** 마음 → 날씨 */
const WEATHER: Record<string, string> = {
  "😊": "☀️", "😆": "☀️", "🥰": "🌈", "😌": "🌤️", "🍚": "🌤️", "🔥": "🌡️",
  "😴": "🌙", "🥱": "☁️", "😵‍💫": "🌪️", "😢": "🌧️", "😤": "⛈️", "🤒": "🌫️",
};
export const weatherOf = (emoji: string | null | undefined) => (emoji ? WEATHER[emoji] ?? "🌥️" : null);

export const WEATHER_LEGEND = [
  ["☀️", "맑음"], ["🌈", "설렘"], ["🌤️", "평온"], ["☁️", "피곤"], ["🌧️", "슬픔"], ["⛈️", "화남"],
] as const;

/** 1~5 숫자만 받아요 */
export const level = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

/** 저장된 마음 전체를 한 줄로: 화면을 연 뒤 마음이 바뀌었는지 비교할 때 써요 */
export function moodVersion(p: {
  mood_emoji: string | null;
  mood_text: string | null;
  mood_need: string | null;
  mood_energy: number | null;
  mood_love: number | null;
  mood_updated_at: string | null;
}) {
  return JSON.stringify([p.mood_updated_at, p.mood_emoji, p.mood_text, p.mood_need, p.mood_energy, p.mood_love]);
}

/** 콕·반응을 한 번에 모아 보내는 최대 횟수 (화면과 서버가 같이 써요) */
export const TAP_BATCH_MAX = 100;
