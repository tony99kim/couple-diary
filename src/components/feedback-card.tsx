import type { ReactNode } from "react";
import { FEEDBACK_KIND_LABELS, FEEDBACK_STATUS, type FeedbackRow } from "@/lib/feedback";
import { photoUrl } from "@/lib/photos";
import { shortDate } from "@/lib/time";
import { PhotoGrid } from "@/components/photo-grid";
import { Badge, Card } from "@/components/ui";

/** 의견 하나. children은 아래쪽 버튼들이에요. */
export function FeedbackCard({ item: f, children }: { item: FeedbackRow; children?: ReactNode }) {
  return (
    <Card className="p-4">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge tone="stone">{FEEDBACK_KIND_LABELS[f.kind]}</Badge>
        <Badge tone={FEEDBACK_STATUS[f.status].tone}>{FEEDBACK_STATUS[f.status].label}</Badge>
        <span className="ml-auto text-[11px] text-stone-500">{[f.name, shortDate(f.created_at)].filter(Boolean).join(" · ")}</span>
      </div>
      <p className="whitespace-pre-wrap text-[15px] leading-6 text-stone-800">{f.content}</p>
      {f.photos.length > 0 && <PhotoGrid className="mt-3" urls={f.photos.map(photoUrl)} />}
      {f.reply && (
        <p className="mt-3 rounded-2xl bg-brand-50/70 px-3.5 py-2.5 text-sm text-stone-700">
          <span className="font-semibold text-brand-600">답장</span> {f.reply}
        </p>
      )}
      {children}
    </Card>
  );
}
