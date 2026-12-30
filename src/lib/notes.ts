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

/** 분류의 형식: 노트가 어떤 모양으로 보이고 적히는지. 바꿔도 이미 적은 노트의 내용은 그대로예요. */
export const NOTE_FORMS = {
  text: { label: "그냥 글", desc: "자유롭게 적는 글" },
  pill: { label: "짧은 단어", desc: "한 줄에 하나씩 적으면 따로 담겨요" },
  check: { label: "체크 목록", desc: "다 한 건 눌러서 체크해요" },
  label: { label: "제목 붙은 글", desc: "생일, 사이즈처럼 제목을 달아요" },
  date: { label: "날짜 붙은 글", desc: "적은 날짜가 같이 보여요" },
} as const;

export type NoteForm = keyof typeof NOTE_FORMS;
export const NOTE_FORM_KEYS = Object.keys(NOTE_FORMS) as NoteForm[];

function isNoteForm(f: unknown): f is NoteForm {
  return typeof f === "string" && Object.hasOwn(NOTE_FORMS, f);
}

const BUILTIN_FORMS: Record<BuiltinKind, NoteForm> = { like: "pill", dislike: "pill", info: "label", moment: "date", idea: "check", promise: "text", letter: "text" };

/** 형식을 고른 적이 없을 때의 형식 */
export function defaultForm(kind: NoteKind): NoteForm {
  return isBuiltinKind(kind) ? BUILTIN_FORMS[kind] : "text";
}

/** 화면에 보이는 분류 하나 */
export type KindItem = { key: NoteKind; label: string; emoji: string; hidden: boolean; form: NoteForm; /** 캐릭터 유행어로 보내는 버튼을 쓸지 (짧은 단어 분류에서만) */ say: boolean };

/**
 * 맞고 틀림이 있어서 상대가 맞아/아니야로 답하는 분류. 나머지는 한 줄만 남겨요.
 * 보여주는 규칙은 모든 분류가 같아요: 처음엔 나만 보고, 보여주기를 켠 글만 상대가 봐요. (DB의 answer_note와 같은 목록이어야 해요)
 */
const YES_NO_KINDS: NoteKind[] = ["like", "dislike", "info"] satisfies BuiltinKind[];
export const asksYesNo = (kind: NoteKind | null) => kind !== null && YES_NO_KINDS.includes(kind);

/** 캐릭터 유행어로 보내는 버튼이 나오는 분류. "분류 바꾸기"에서 켜고 꺼요. */
export const isSayingKind = (kind: KindItem | undefined) => !!kind?.say && kind.form === "pill";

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
    const { key, label, emoji, hidden, form, say } = r as Record<string, unknown>;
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
      form: isNoteForm(form) ? form : defaultForm(key),
      // 켜고 끄는 칸이 생기기 전에 만든 분류는 이름을 보고 처음 값을 정해요
      say: typeof say === "boolean" ? say : name.includes("유행어"),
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
  for (const key of BUILTIN_KEYS) if (!has.has(key)) kinds.push({ key, label: NOTE_KINDS[key].label, emoji: NOTE_KINDS[key].emoji, hidden: false, form: defaultForm(key), say: false });
  for (const key of new Set(used)) if (!has.has(key) && !isBuiltinKind(key)) kinds.push({ key, label: "이름 없는 분류", emoji: "⭐", hidden: false, form: defaultForm(key), say: false });
  return kinds;
}

/** 적는 칸의 예시. 이름이나 형식을 바꾼 분류에는 기본 예시가 안 맞을 수 있어서 이름으로 안내해요. */
export function placeholderFor(kind: KindItem) {
  if (isBuiltinKind(kind.key) && kind.label === NOTE_KINDS[kind.key].label && kind.form === defaultForm(kind.key)) return NOTE_KINDS[kind.key].placeholder;
  return kind.form === "pill" ? `${kind.label}\n한 줄에 하나씩 적으면 따로 담겨요` : `${kind.label}에 담을 이야기`;
}

/** 위시·일기로 옮길 수 있는 분류 (직접 만든 분류는 둘 다) */
export const canMoveToWish = (kind: NoteKind) => kind === "idea" || !isBuiltinKind(kind);
export const canMoveToDiary = (kind: NoteKind) => kind === "letter" || !isBuiltinKind(kind);

/** 보여준 노트에 하는 답 */
export const NOTE_ANSWERS = { yes: { emoji: "⭕", label: "맞아" }, no: { emoji: "❌", label: "아니야" }, note: { emoji: "💬", label: "한 줄" } } as const;
export type AnswerKey = keyof typeof NOTE_ANSWERS;
export type NoteAnswer = { answer: AnswerKey; memo: string | null };

/** 상대가 나에 대해 적고 나에게 보여준 노트. 직접 만든 분류면 kind가 null이에요. */
export type ReceivedNote = { id: string; kind: BuiltinKind | null; label: string | null; content: string; updated_at: string; answer: AnswerKey | null; memo: string | null };

/** 맞는지 아직 답하지 않은 수. 한 줄만 남기는 글은 안 남겨도 되니 세지 않아요. */
export const waitingCount = (notes: ReceivedNote[]) => notes.filter((n) => asksYesNo(n.kind) && !n.answer).length;

export type PartnerNote = {
  id: string;
  kind: NoteKind;
  label: string | null;
  content: string;
  pinned: boolean;
  done_at: string | null;
  /** 지금 상대에게 보여주고 있는지 */
  shown: boolean;
  /** 보여준 노트에 상대가 한 답 */
  answer: NoteAnswer | null;
  created_at: string;
  updated_at: string;
};

export const NOTE_MAX = 5000;
export const NOTE_LABEL_MAX = 20;
/** 한 번에 담을 수 있는 개수 */
export const NOTE_BATCH_MAX = 50;

/** "제목 붙은 글"에서 바로 고르는 제목 */
export const INFO_LABELS = ["생일", "사이즈", "MBTI", "알레르기", "일정", "건강"] as const;

/** 적은 글을 담을 조각으로 나눠요. "짧은 단어"만 한 줄에 하나씩 나누고, 나머지는 통째로 담아요. 붙여넣은 목록의 "- ", "1. " 같은 앞머리는 떼요. */
export function splitNote(form: NoteForm, raw: string): string[] {
  const all = raw.trim().slice(0, NOTE_MAX);
  if (!all) return [];
  if (form !== "pill") return [all];
  const lines = all
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•·]\s+|\d{1,2}[.)]\s+)/, "").trim())
    .filter((l) => l && !/^[-_=\s]+$/.test(l));
  return [...new Set(lines)];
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
