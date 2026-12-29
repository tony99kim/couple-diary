/** 따로 켜고 끌 수 있는 알림 종류. 설정 화면과 알림 보내기가 같이 써요. 더할 때는 알림 그림 public/icons/push-<key>.png(192px)도 넣어요. */
export const PUSH_KINDS = [
  { key: "reminder", emoji: "🌙", label: "밤 9시 반 기도 알림", desc: "그날 기도를 안 썼을 때" },
  { key: "prayer", emoji: "🙏", label: "기도", desc: "상대가 기도를 보냈을 때" },
  { key: "mood", emoji: "🌤️", label: "마음", desc: "기분을 바꾸거나, 챙겨줬거나, 오늘 어떤지 물어봤을 때" },
  { key: "react", emoji: "🤗", label: "안아주기와 콕", desc: "마음 반응이나 콕을 보냈을 때" },
  { key: "diary", emoji: "📔", label: "새 일기", desc: "함께 보는 일기를 올렸을 때" },
  { key: "comment", emoji: "💬", label: "댓글과 하트", desc: "댓글이나 하트가 달렸을 때" },
  { key: "answer", emoji: "💭", label: "오늘의 질문", desc: "상대가 답했을 때" },
  { key: "talk", emoji: "🤫", label: "이따 말해줄게", desc: "말해줄 얘기가 생기거나 궁금해할 때" },
  { key: "wish", emoji: "📍", label: "위시와 일정", desc: "새로 담거나 ♥를 눌렀을 때" },
  { key: "note", emoji: "📝", label: "노트", desc: "상대가 노트를 보여주거나, 내 노트에 답하거나, 자기에 대해 알려달라고 할 때" },
  { key: "cycle", emoji: "🌷", label: "챙김 달력", desc: "월경 예정일 3일 전과 1일 전 아침에" },
  { key: "feedback", emoji: "💌", label: "의견", desc: "보낸 의견이 반영됐을 때" },
] as const;

export type PushKind = (typeof PUSH_KINDS)[number]["key"];
export const isPushKind = (k: unknown): k is PushKind => PUSH_KINDS.some((x) => x.key === k);

const BY_TAG: Record<string, PushKind> = {
  "mood-care": "mood",
  "mood-react": "react",
  poke: "react",
  heart: "comment",
  plan: "wish",
};

/** 알림의 tag로 종류를 알아내요. 모르는 tag면 null이고, 그런 알림은 늘 보내요. */
export function pushKindOf(tag: string | undefined): PushKind | null {
  if (!tag) return null;
  const kind = BY_TAG[tag] ?? tag.split("-")[0];
  return isPushKind(kind) ? kind : null;
}
