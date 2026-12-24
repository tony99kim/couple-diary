/** 위시 종류: 목록·자세히 보기·알림이 모두 이 표를 써요 */
export const WISH_KINDS = {
  place: { label: "가고 싶은 곳", noun: "장소", emoji: "📍", placeholder: "예: 성수 ○○카페", shared: true, done: "다녀왔어요" },
  food: { label: "먹고 싶은 것", noun: "음식", emoji: "🍜", placeholder: "예: 을지로 노가리", shared: true, done: "먹었어요" },
  gift: { label: "받고 싶은 선물", noun: "선물", emoji: "🎁", placeholder: "예: 핸드크림", shared: false, done: "받았어요" },
  like: { label: "좋아하는 것", noun: "항목", emoji: "💗", placeholder: "예: 딸기 케이크", shared: false, done: "" },
} as const;

export type WishKind = keyof typeof WISH_KINDS;

export function isWishKind(k: unknown): k is WishKind {
  return typeof k === "string" && Object.hasOwn(WISH_KINDS, k);
}

/** "instagram.com/..."처럼 https:// 없이 붙여넣어도 링크가 되게 (javascript: 같은 건 링크로 안 써요) */
export function normalizeUrl(raw: string): string | null {
  const s = raw.trim().slice(0, 2000);
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/** 선물 가격대 (1~4) */
export const PRICES = { 1: "3만 원 이하", 2: "5만 원 이하", 3: "10만 원 이하", 4: "10만 원 넘게" } as const;
export type PriceTier = keyof typeof PRICES;
export function isPrice(n: unknown): n is PriceTier {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 4;
}

/** 동네 이름은 짧게 ("성수", "연남동") */
export const AREA_MAX = 20;

/**
 * 다른 앱에서 공유하거나 복사한 글에서 링크와 이름을 골라내요.
 * 네이버 지도: "[네이버 지도]\n가게이름\n주소\nhttps://naver.me/…"
 * 카카오맵: "[카카오맵] 가게이름\n주소\nhttps://kko.to/…"
 * 인스타그램: 링크만 와요 (이름은 비워 둬요)
 */
export function parseShared(raw: string, sharedTitle = ""): { url: string; title: string } {
  const s = raw.slice(0, 3000);
  const url = s.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? "";
  const lines = s
    .split(/\r?\n/)
    .map((l) => l.replace(/https?:\/\/\S+/gi, "").trim())
    .filter(Boolean);
  let title = "";
  for (const line of lines) {
    const rest = line.replace(/^\[[^\]]{1,20}\]\s*/, "").trim();
    if (!rest) continue; // "[네이버 지도]"만 있는 줄
    if (/^(서울|경기|인천|부산|대구|대전|광주|울산|세종|강원|충[청북남]|전[라북남]|경[상북남]|제주)/.test(rest)) continue; // 주소 줄
    title = rest;
    break;
  }
  const t = sharedTitle.trim();
  if (!title && t && !/^(instagram|인스타그램|네이버 ?지도|카카오맵)$/i.test(t)) title = t;
  return { url, title: title.slice(0, 100) };
}
