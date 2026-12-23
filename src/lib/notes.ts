/** 상대방 노트 분류: 적는 칸·목록·고치기 창이 모두 이 표를 써요 */
export const NOTE_KINDS = {
  like: { label: "좋아하는 것", emoji: "💗", placeholder: "예: 딸기 케이크\n한 줄에 하나씩 적으면 따로 담겨요" },
  dislike: { label: "싫어하는 것", emoji: "🙅", placeholder: "예: 오이\n한 줄에 하나씩 적으면 따로 담겨요" },
  info: { label: "알아둘 것", emoji: "📌", placeholder: "예: 11월 3일" },
  moment: { label: "기억할 순간", emoji: "🌷", placeholder: "고마웠던 일, 귀여웠던 말, 같이 웃은 순간" },
  idea: { label: "해주고 싶은 것", emoji: "🎁", placeholder: "선물, 데이트, 데려가고 싶은 곳 (링크도 돼요)" },
  promise: { label: "나의 다짐", emoji: "🌱", placeholder: "예: 끝까지 듣고 대답하기" },
  letter: { label: "하고 싶은 말", emoji: "✉️", placeholder: "아직 못 한 말, 편지에 쓸 문장을 모아 두세요" },
} as const;

export type NoteKind = keyof typeof NOTE_KINDS;
export const NOTE_KIND_KEYS = Object.keys(NOTE_KINDS) as NoteKind[];

export function isNoteKind(k: unknown): k is NoteKind {
  return typeof k === "string" && Object.hasOwn(NOTE_KINDS, k);
}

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

export function promptFor(day: string, name: string) {
  const n = Math.floor(Date.parse(day) / 86400000);
  const p = PROMPTS[n % PROMPTS.length];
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
