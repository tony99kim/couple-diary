/** 위시의 기본 분류. 이름과 하는 일은 바뀌지 않고, 새 분류는 두 사람이 따로 만들어요 (WishKindRow). */
export const WISH_KINDS = {
  place: { label: "가고 싶은 곳", noun: "장소", emoji: "📍", placeholder: "예: 성수 ○○카페", shared: true, done: "다녀왔어요", want: "가고" },
  food: { label: "먹고 싶은 것", noun: "음식", emoji: "🍜", placeholder: "예: 을지로 노가리", shared: true, done: "먹었어요", want: "먹고" },
  gift: { label: "받고 싶은 선물", noun: "선물", emoji: "🎁", placeholder: "예: 핸드크림", shared: false, done: "받았어요", want: "" },
  like: { label: "좋아하는 것", noun: "항목", emoji: "💗", placeholder: "예: 딸기 케이크", shared: false, done: "", want: "" },
} as const;

export type BuiltinWishKind = keyof typeof WISH_KINDS;
/** 기본 분류 이름이거나, 직접 만든 분류의 번호("c_…") */
export type WishKind = string;

/** 분류 하나가 화면에서 쓰는 말 */
export type WishKindMeta = {
  label: string;
  noun: string;
  emoji: string;
  placeholder: string;
  /** 둘이 함께 하는 것 (다녀온 기록과 ♥가 있어요) */
  shared: boolean;
  done: string;
  /** "나도 ○○ 싶어"의 ○○ */
  want: string;
};

export function isBuiltinWishKind(k: unknown): k is BuiltinWishKind {
  return typeof k === "string" && Object.hasOwn(WISH_KINDS, k);
}
export function isCustomWishKind(k: unknown): k is string {
  return typeof k === "string" && /^c_[a-z0-9]{8,20}$/.test(k);
}
/** 둘이 함께 하지 않는 분류 ("나의 것 / 상대의 것"으로 나뉘어요). DB에서 고를 때 써요. */
export const PERSONAL_KINDS = "(gift,like)";

/** 직접 만든 분류. 두 사람 모두에게 보여요. */
export type WishKindRow = { key: string; label: string; emoji: string };

export const WISH_LABEL_MAX = 12;
export const CUSTOM_KINDS_MAX = 20;
export const WISH_EMOJIS = ["⭐", "🎬", "🎵", "📚", "🎮", "🎨", "🎤", "🎡", "🏕️", "🏖️", "🏃", "⚽", "🧘", "🍳", "☕", "🍰", "🛍️", "👗", "🏠", "🐶", "📷", "💌", "💡", "✨"] as const;

export function customMeta({ label, emoji }: WishKindRow): WishKindMeta {
  return { label, noun: "항목", emoji, placeholder: `${label}에 담을 것`, shared: true, done: "했어요", want: "하고" };
}

/** 분류에 맞는 말. 없는 분류면 null이에요. */
export function wishMeta(kind: unknown, custom: WishKindRow[]): WishKindMeta | null {
  if (isBuiltinWishKind(kind)) return WISH_KINDS[kind];
  const row = custom.find((k) => k.key === kind);
  return row ? customMeta(row) : null;
}

/** 위시 화면 위쪽 탭 하나. 순서와 숨김은 사람마다 달라요. */
export type WishTab = { key: string; label: string; emoji: string; hidden: boolean };

const PLAN_TAB = { key: "plan", label: "일정", emoji: "🗓" };
const MEMORY_TAB = { key: "memories", label: "우리 추억", emoji: "📸" };
const isTabKey = (k: unknown): k is string => k === "plan" || k === "memories" || isBuiltinWishKind(k) || isCustomWishKind(k);

/** 저장하거나 불러온 탭 순서에서 쓸 수 있는 것만 남겨요 */
export function cleanTabs(raw: unknown): { key: string; hidden: boolean }[] {
  if (!Array.isArray(raw)) return [];
  const out = new Map<string, boolean>();
  for (const r of raw.slice(0, 60)) {
    if (r && typeof r === "object" && isTabKey(r.key) && !out.has(r.key)) out.set(r.key, r.hidden === true);
  }
  return [...out].map(([key, hidden]) => ({ key, hidden }));
}

/** 내가 정한 순서대로 놓은 탭. 순서를 정한 뒤 새로 생긴 분류는 뒤에 붙어요 ("우리 추억"이 맨 끝이면 그 앞). */
export function mergeTabs(saved: unknown, custom: WishKindRow[]): WishTab[] {
  const basic = (key: BuiltinWishKind) => ({ key, label: WISH_KINDS[key].label, emoji: WISH_KINDS[key].emoji });
  const all = [basic("place"), PLAN_TAB, basic("food"), basic("gift"), basic("like"), ...custom, MEMORY_TAB];
  const tabs = cleanTabs(saved).flatMap(({ key, hidden }) => {
    const tab = all.find((t) => t.key === key);
    return tab ? [{ key, label: tab.label, emoji: tab.emoji, hidden }] : [];
  });
  for (const { key, label, emoji } of all) {
    if (tabs.some((t) => t.key === key)) continue;
    const at = tabs.at(-1)?.key === "memories" ? tabs.length - 1 : tabs.length;
    tabs.splice(at, 0, { key, label, emoji, hidden: false });
  }
  return tabs;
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
