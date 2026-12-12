/** 위시 종류: 목록·자세히 보기·알림이 모두 이 표를 써요 */
export const WISH_KINDS = {
  place: { label: "가고 싶은 곳", emoji: "📍", placeholder: "예: 성수 ○○카페", shared: true, done: "다녀왔어요" },
  food: { label: "먹고 싶은 것", emoji: "🍜", placeholder: "예: 을지로 노가리", shared: true, done: "먹었어요" },
  gift: { label: "받고 싶은 선물", emoji: "🎁", placeholder: "예: 핸드크림", shared: false, done: "받았어요" },
  like: { label: "좋아하는 것", emoji: "💗", placeholder: "예: 딸기 케이크", shared: false, done: "" },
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
