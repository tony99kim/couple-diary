/**
 * 분류의 형식: 적는 칸과 다녀온(해 본) 뒤에 남기는 것이 달라요. 바꿔도 이미 담은 위시의 내용은 그대로예요.
 * 화면과 서버는 분류 이름 대신 여기 값(area, trip, price, record, want)을 보고 움직여요.
 */
const FORMS = {
  todo: { noun: "항목", shared: true, done: "했어요", want: "하고", area: false, trip: false, price: false, record: true },
  place: { noun: "장소", shared: true, done: "다녀왔어요", want: "가고", area: true, trip: true, price: false, record: true },
  food: { noun: "음식", shared: true, done: "먹었어요", want: "먹고", area: true, trip: false, price: false, record: true },
  watch: { noun: "항목", shared: true, done: "봤어요", want: "보고", area: false, trip: false, price: false, record: true },
  buy: { noun: "항목", shared: true, done: "샀어요", want: "사고", area: false, trip: false, price: true, record: true },
  check: { noun: "항목", shared: true, done: "했어요", want: "", area: false, trip: false, price: false, record: false },
  each: { noun: "항목", shared: false, done: "", want: "", area: false, trip: false, price: false, record: false },
  // "받고 싶은 선물" 하나만 써요 (몰래 찜은 DB가 이 분류에만 허락해서 고를 수 없어요)
  gift: { noun: "선물", shared: false, done: "받았어요", want: "", area: false, trip: false, price: true, record: false },
} as const;
export type WishForm = keyof typeof FORMS;

/** 직접 만든 분류에서 고를 수 있는 형식 (DB의 wish_kinds_form_check와 같은 목록이어야 해요) */
export const WISH_FORMS = {
  todo: { emoji: "🙌", label: "함께 할 일", desc: "하고 나면 날짜, 별점, 사진, 후기를 남겨요" },
  place: { emoji: "📍", label: "갈 곳", desc: "동네와 데이트·여행을 적고, 일정도 짜요" },
  food: { emoji: "🍜", label: "먹을 것", desc: "동네를 적고, 먹은 뒤 별점과 사진을 남겨요" },
  watch: { emoji: "🎬", label: "볼 것", desc: "영화나 책처럼, 보고 나서 별점과 후기를 남겨요" },
  buy: { emoji: "🛍️", label: "살 것", desc: "가격대를 적고, 산 뒤 별점과 후기를 남겨요" },
  check: { emoji: "☑️", label: "체크 목록", desc: "목록에서 바로 체크해요. 사진과 후기는 없어요" },
  each: { emoji: "👫", label: "각자 적는 것", desc: "나의 것과 상대의 것으로 나눠서 보여요" },
} as const;
export type PickForm = keyof typeof WISH_FORMS;
export const WISH_FORM_KEYS = Object.keys(WISH_FORMS) as PickForm[];
export const toPickForm = (f: unknown): PickForm => (typeof f === "string" && Object.hasOwn(WISH_FORMS, f) ? (f as PickForm) : "todo");

/** 위시의 기본 분류. 이름과 형식은 바뀌지 않고, 새 분류는 두 사람이 따로 만들어요 (WishKindRow). */
export const WISH_KINDS = {
  place: { label: "가고 싶은 곳", emoji: "📍", placeholder: "예: 성수 ○○카페", form: "place", ...FORMS.place },
  food: { label: "먹고 싶은 것", emoji: "🍜", placeholder: "예: 을지로 노가리", form: "food", ...FORMS.food },
  gift: { label: "받고 싶은 선물", emoji: "🎁", placeholder: "예: 핸드크림", form: "gift", ...FORMS.gift },
  like: { label: "좋아하는 것", emoji: "💗", placeholder: "예: 딸기 케이크", form: "each", ...FORMS.each },
} as const;

export type BuiltinWishKind = keyof typeof WISH_KINDS;
/** 기본 분류 이름이거나, 직접 만든 분류의 번호("c_…") */
export type WishKind = string;

/** 분류 하나가 화면에서 쓰는 말과 칸 */
export type WishKindMeta = {
  label: string;
  emoji: string;
  placeholder: string;
  form: WishForm;
  noun: string;
  /** 한 목록에 같이 담는 것. 아니면 "나의 것 / 상대의 것"으로 나뉘어요. */
  shared: boolean;
  /** 끝냈을 때의 말. 비어 있으면 끝내는 표시가 없어요. */
  done: string;
  /** "나도 ○○ 싶어"의 ○○. 비어 있으면 ♥가 없어요. */
  want: string;
  /** 동네 칸 (일정 만들 때도 골라요) */
  area: boolean;
  /** 데이트·여행 고르기와 일정 짜기 */
  trip: boolean;
  /** 가격대 칸 */
  price: boolean;
  /** 끝낸 뒤 날짜·별점·사진·후기를 남기고 "우리 추억"에 모여요 */
  record: boolean;
};

export function isBuiltinWishKind(k: unknown): k is BuiltinWishKind {
  return typeof k === "string" && Object.hasOwn(WISH_KINDS, k);
}
export function isCustomWishKind(k: unknown): k is string {
  return typeof k === "string" && /^c_[a-z0-9]{8,20}$/.test(k);
}

/** 직접 만든 분류. 두 사람 모두에게 보여요. */
export type WishKindRow = { key: string; label: string; emoji: string; form: PickForm };

export const WISH_LABEL_MAX = 12;
export const CUSTOM_KINDS_MAX = 20;
export const WISH_EMOJIS = ["⭐", "🎬", "🎵", "📚", "🎮", "🎨", "🎤", "🎡", "🏕️", "🏖️", "🏃", "⚽", "🧘", "🍳", "☕", "🍰", "🛍️", "👗", "🏠", "🐶", "📷", "💌", "💡", "✨"] as const;

export function customMeta({ label, emoji, form }: WishKindRow): WishKindMeta {
  return { label, emoji, placeholder: `${label}에 담을 것`, form, ...FORMS[form] };
}

/** 분류에 맞는 말. 없는 분류면 null이에요. */
export function wishMeta(kind: unknown, custom: WishKindRow[]): WishKindMeta | null {
  if (isBuiltinWishKind(kind)) return WISH_KINDS[kind];
  const row = custom.find((k) => k.key === kind);
  return row ? customMeta(row) : null;
}

/** 조건에 맞는 분류들 (DB에서 고를 때 써요) */
export function kindsWith(custom: WishKindRow[], test: (m: WishKindMeta) => boolean): WishKind[] {
  return [...Object.keys(WISH_KINDS), ...custom.map((k) => k.key)].filter((key) => test(wishMeta(key, custom)!));
}

/** 위시 화면 위쪽 탭 하나. 순서와 숨김은 사람마다 달라요. form은 직접 만든 분류에만 있어요. */
export type WishTab = { key: string; label: string; emoji: string; hidden: boolean; form?: PickForm };

const MEMORY_TAB = { key: "memories", label: "우리 추억", emoji: "📸" };
const isTabKey = (k: unknown): k is string => k === "memories" || isBuiltinWishKind(k) || isCustomWishKind(k);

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
  const all: Omit<WishTab, "hidden">[] = [basic("place"), basic("food"), basic("gift"), basic("like"), ...custom, MEMORY_TAB];
  const tabs = cleanTabs(saved).flatMap(({ key, hidden }) => {
    const tab = all.find((t) => t.key === key);
    return tab ? [{ ...tab, hidden }] : [];
  });
  for (const tab of all) {
    if (tabs.some((t) => t.key === tab.key)) continue;
    const at = tabs.at(-1)?.key === "memories" ? tabs.length - 1 : tabs.length;
    tabs.splice(at, 0, { ...tab, hidden: false });
  }
  return tabs;
}

/** "instagram.com/..."처럼 https:// 없이 붙여넣어도 링크가 되게 (javascript: 같은 건 링크로 안 써요) */
export function normalizeUrl(raw: string): string | null {
  const s = raw.trim().slice(0, 2000);
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/** 가격대 (1~4) */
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
