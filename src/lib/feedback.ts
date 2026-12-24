export const FEEDBACK_KIND_LABELS = {
  idea: "✨ 추가하고 싶은 것",
  bug: "😣 불편한 점",
  review: "💬 후기",
} as const;

export const FEEDBACK_COPY_TAG = { idea: "추가", bug: "불편", review: "후기" } as const;

export const FEEDBACK_STATUS = {
  new: { label: "접수됨", tone: "stone" },
  doing: { label: "🔧 고치는 중", tone: "amber" },
  done: { label: "✅ 반영 완료", tone: "brand" },
} as const;

export type FeedbackKind = keyof typeof FEEDBACK_KIND_LABELS;
export type FeedbackStatusValue = keyof typeof FEEDBACK_STATUS;
export type FeedbackRow = {
  id: string;
  kind: FeedbackKind;
  content: string;
  photos: string[];
  status: FeedbackStatusValue;
  reply: string | null;
  created_at: string;
  /** 운영자 의견함에서만 있어요 */
  name?: string | null;
};
