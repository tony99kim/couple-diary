/** 상대방 노트의 기본 분류. 이름·순서·숨김은 사람마다 바꿀 수 있어요 (mergeKinds). */
export const NOTE_KINDS = {
  like: { label: "좋아하는 것", emoji: "💗", placeholder: "예: 딸기 케이크\n한 줄에 하나씩 적으면 따로 담겨요" },
  dislike: { label: "싫어하는 것", emoji: "🙅", placeholder: "예: 오이\n한 줄에 하나씩 적으면 따로 담겨요" },
  info: { label: "알아둘 것", emoji: "📌", placeholder: "예: 11월 3일" },
  moment: { label: "기억할 순간", emoji: "🌷", placeholder: "고마웠던 일, 귀여웠던 말, 같이 웃은 순간" },
  idea: { label: "해주고 싶은 것", emoji: "🎁", placeholder: "선물, 데이트, 데려가고 싶은 곳 (링크도 돼요)" },
  promise: { label: "나의 다짐", emoji: "🌱", placeholder: "예: 끝까지 듣고 대답하기" },
  letter: { label: "하고 싶은 말", emoji: "✉️", placeholder: "아직 못 한 말, 편지에 쓸 문장을 모아 두세요" },
} as const;

export type BuiltinKind = keyof typeof NOTE_KINDS;
/** 기본 분류 이름이거나, 직접 만든 분류의 번호("c_…") */
export type NoteKind = string;
const BUILTIN_KEYS = Object.keys(NOTE_KINDS) as BuiltinKind[];

export function isBuiltinKind(k: string): k is BuiltinKind {
  return Object.hasOwn(NOTE_KINDS, k);
}

export function isNoteKind(k: unknown): k is NoteKind {
  return typeof k === "string" && (isBuiltinKind(k) || /^c_[a-z0-9]{8,20}$/.test(k));
}

/** 화면에 보이는 분류 하나 */
export type KindItem = { key: NoteKind; label: string; emoji: string; hidden: boolean };

export const KIND_LABEL_MAX = 12;
export const KINDS_MAX = 30;
export const KIND_EMOJIS = ["💗", "🙅", "📌", "🌷", "🎁", "🌱", "✉️", "✈️", "🍽️", "☕", "🎬", "🎵", "📚", "👗", "💄", "💊", "🏃", "🐶", "👨‍👩‍👧", "💼", "🎂", "💡", "😂", "⭐"] as const;

/** 저장하거나 불러온 분류 목록에서 쓸 수 있는 것만 남겨요 */
export function cleanKinds(raw: unknown): KindItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: KindItem[] = [];
  for (const r of raw.slice(0, KINDS_MAX)) {
    if (!r || typeof r !== "object") continue;
    const { key, label, emoji, hidden } = r as Record<string, unknown>;
    if (!isNoteKind(key) || seen.has(key)) continue;
    const name = typeof label === "string" ? label.trim().slice(0, KIND_LABEL_MAX) : "";
    const base = isBuiltinKind(key) ? NOTE_KINDS[key] : null;
    if (!name && !base) continue;
    seen.add(key);
    out.push({
      key,
      label: name || base!.label,
      emoji: KIND_EMOJIS.find((e) => e === emoji) ?? base?.emoji ?? "⭐",
      hidden: hidden === true,
    });
  }
  return out;
}

/**
 * 내가 정한 분류 목록. 저장한 적이 없으면 기본 분류 그대로예요.
 * 목록에 없는 분류의 노트가 남아 있으면 "이름 없는 분류"로 보여 줘요 (노트가 안 보이게 되는 일이 없게).
 */
export function mergeKinds(saved: unknown, used: NoteKind[]): KindItem[] {
  const kinds = cleanKinds(saved);
  const has = new Set(kinds.map((k) => k.key));
  for (const key of BUILTIN_KEYS) if (!has.has(key)) kinds.push({ key, label: NOTE_KINDS[key].label, emoji: NOTE_KINDS[key].emoji, hidden: false });
  for (const key of new Set(used)) if (!has.has(key) && !isBuiltinKind(key)) kinds.push({ key, label: "이름 없는 분류", emoji: "⭐", hidden: false });
  return kinds;
}

/** 적는 칸의 예시. 이름을 바꾼 분류에는 기본 예시가 안 맞을 수 있어서 이름으로 안내해요. */
export function placeholderFor(kind: KindItem) {
  if (isBuiltinKind(kind.key) && kind.label === NOTE_KINDS[kind.key].label) return NOTE_KINDS[kind.key].placeholder;
  return splitsByLine(kind.key) ? `${kind.label}\n한 줄에 하나씩 적으면 따로 담겨요` : `${kind.label}에 담을 이야기`;
}

/** 위시·일기로 옮길 수 있는 분류 (직접 만든 분류는 둘 다) */
export const canMoveToWish = (kind: NoteKind) => kind === "idea" || !isBuiltinKind(kind);
export const canMoveToDiary = (kind: NoteKind) => kind === "letter" || !isBuiltinKind(kind);

export type PartnerNote = {
  id: string;
  kind: NoteKind;
  label: string | null;
  content: string;
  pinned: boolean;
  done_at: string | null;
  created_at: string;
  updated_at: string;
};

export const NOTE_MAX = 5000;
export const NOTE_LABEL_MAX = 20;
/** 한 번에 담을 수 있는 개수 */
export const NOTE_BATCH_MAX = 50;

/** "알아둘 것"에서 바로 고르는 이름 */
export const INFO_LABELS = ["생일", "사이즈", "MBTI", "알레르기", "일정", "건강"] as const;

/** 짧은 말은 한 줄에 하나씩 따로 담아요 */
export function splitsByLine(kind: NoteKind) {
  return kind === "like" || kind === "dislike";
}

/** 적은 글을 담을 조각으로 나눠요. 붙여넣은 목록의 "- ", "1. " 같은 앞머리는 떼요. */
export function splitNote(kind: NoteKind, raw: string): string[] {
  const all = raw.trim().slice(0, NOTE_MAX);
  if (!all) return [];
  if (!splitsByLine(kind)) return [all];
  const lines = all
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•·]\s+|\d{1,2}[.)]\s+)/, "").trim())
    .filter((l) => l && !/^[-_=\s]+$/.test(l));
  return [...new Set(lines)];
}

/** 하루에 하나씩 바뀌는 질문. {name}은 상대 이름이에요. */
const PROMPTS: { kind: NoteKind; q: string }[] = [
  { kind: "moment", q: "최근에 {name}에게 고마웠던 일은?" },
  { kind: "like", q: "{name}, 요즘 뭐 먹을 때 제일 행복해 보여요?" },
  { kind: "idea", q: "{name}에게 해주면 좋아할 것 같은 일은?" },
  { kind: "info", q: "{name}에 대해 새로 알게 된 건?" },
  { kind: "moment", q: "{name}, 언제 제일 귀여웠어요?" },
  { kind: "dislike", q: "{name}, 힘들어하거나 못 먹는 게 있나요?" },
  { kind: "promise", q: "{name}에게 이것만은 지키고 싶다면?" },
  { kind: "like", q: "{name}, 어떤 노래나 영화를 좋아해요?" },
  { kind: "letter", q: "{name}에게 아직 못 한 말이 있나요?" },
  { kind: "idea", q: "지나가듯 갖고 싶다고 한 게 있었나요?" },
];

/** 숨긴 분류의 질문은 빼요. 물어볼 게 없으면 null. */
export function promptFor(day: string, name: string, visible: NoteKind[]) {
  const list = PROMPTS.filter((p) => visible.includes(p.kind));
  if (list.length === 0) return null;
  const n = Math.floor(Date.parse(day) / 86400000);
  const p = list[n % list.length];
  return { kind: p.kind, q: p.q.replace("{name}", name) };
}

/** 글 속 링크를 따로 떼어 내요 (목록에서 누를 수 있게) */
export function pullLinks(content: string): { text: string; links: string[] } {
  const links = [...new Set(content.match(/https?:\/\/[^\s<>"']+/gi) ?? [])];
  const text = content
    .replace(/https?:\/\/[^\s<>"']+/gi, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text, links };
}
