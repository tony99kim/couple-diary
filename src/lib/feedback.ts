export const FEEDBACK_KIND_LABELS = {
  idea: "✨ 추가하고 싶은 것",
  bug: "😣 불편한 점",
  review: "💬 후기",
} as const;

export const FEEDBACK_COPY_TAG = { idea: "추가", bug: "불편", review: "후기" } as const;

export type FeedbackKind = keyof typeof FEEDBACK_KIND_LABELS;
export type FeedbackStatusValue = "new" | "doing" | "done";
