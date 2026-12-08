"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { recordVisit } from "@/app/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, Card, inputClass } from "@/components/ui";

type Props = { id: string; today: string; initial: { visited_on: string | null; review: string | null; photos: string[] } };

export function VisitForm({ id, today, initial }: Props) {
  const [date, setDate] = useState(initial.visited_on ?? today);
  const [review, setReview] = useState(initial.review ?? "");
  const [photos, setPhotos] = useState<string[]>(initial.photos);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <p className="mb-2 text-sm font-semibold text-stone-600">언제 갔어요?</p>
        <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
      </Card>
      <Card>
        <p className="mb-2 text-sm font-semibold text-stone-600">사진</p>
        <PhotoPicker value={photos} onChange={setPhotos} />
      </Card>
      <Card>
        <p className="mb-2 text-sm font-semibold text-stone-600">한 줄 후기</p>
        <textarea value={review} onChange={(e) => setReview(e.target.value)} rows={3} placeholder="분위기, 맛, 다음에 또 올지…" className={`${inputClass} resize-none`} />
      </Card>
      {error && <p className="px-2 text-sm text-brand-600">{error}</p>}
      <Button
        size="lg"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              await recordVisit({ id, visited_on: date, review, photos });
            } catch (e) {
              unstable_rethrow(e);
              setError("저장하지 못했어요. 다시 시도해 주세요.");
            }
          })
        }
      >
        {pending ? "저장 중…" : "추억으로 남기기 📸"}
      </Button>
    </div>
  );
}
