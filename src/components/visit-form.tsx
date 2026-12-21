"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { recordVisit, unvisitWish } from "@/app/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { useUnsavedUploads } from "@/lib/unsaved-uploads";
import { Button, Card, cx, inputClass } from "@/components/ui";

type Props = {
  id: string;
  kind: "place" | "food";
  today: string;
  initial: { done: boolean; visited_on: string | null; review: string | null; photos: string[] };
};

/** 방문 상태: 처음엔 "아직 안 가봤어요", 다녀오면 날짜·사진·후기를 남겨요 */
export function VisitForm({ id, kind, today, initial }: Props) {
  const words =
    kind === "food"
      ? { not: "아직 안 먹어봤어요", yes: "먹었어요", when: "언제 먹었어요?", undo: "안 먹어본 걸로 바꾸기" }
      : { not: "아직 안 가봤어요", yes: "다녀왔어요", when: "언제 갔어요?", undo: "안 가본 걸로 바꾸기" };
  const [visited, setVisited] = useState(initial.done);
  const [date, setDate] = useState(initial.visited_on ?? today);
  const [review, setReview] = useState(initial.review ?? "");
  const [photos, setPhotos] = useState<string[]>(initial.photos);
  const uploads = useUnsavedUploads(initial.photos);
  // 화면을 열었을 때 값. 저장할 때 같이 보내서, 그 사이 상대가 바꾼 사진·후기를 지우지 않게 해요.
  const [base] = useState(() => ({ visited_on: initial.visited_on, review: initial.review, photos: initial.photos }));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<{ gone?: boolean } | void>) =>
    start(async () => {
      try {
        setError(null);
        const res = await fn();
        if (res && res.gone) setError("그사이 이 위시가 지워져서 저장하지 못했어요.");
      } catch (e) {
        unstable_rethrow(e);
        setError("저장하지 못했어요. 다시 시도해 주세요.");
      }
    });

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <p className="mb-3 text-sm font-semibold text-stone-600">방문 여부</p>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-brand-50/70 p-1">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => setVisited(v)}
              className={cx(
                "whitespace-nowrap rounded-full py-2.5 text-sm font-semibold transition",
                visited === v ? "bg-white text-brand-600 shadow-soft" : "text-stone-500",
              )}
            >
              {v ? `✅ ${words.yes}` : words.not}
            </button>
          ))}
        </div>
        {!visited && !initial.done && (
          <p className="mt-3 px-1 text-sm text-stone-400">
            다녀오면 &lsquo;{words.yes}&rsquo;를 눌러 날짜와 사진을 남길 수 있어요.
          </p>
        )}
      </Card>

      {visited && (
        <>
          <Card>
            <p className="mb-2 text-sm font-semibold text-stone-600">{words.when}</p>
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Card>
          <Card>
            <p className="mb-2 text-sm font-semibold text-stone-600">사진 (선택)</p>
            <PhotoPicker
              value={photos}
              onChange={(next) => {
                uploads.track(next);
                setPhotos(next);
              }}
            />
          </Card>
          <Card>
            <p className="mb-2 text-sm font-semibold text-stone-600">한 줄 후기 (선택)</p>
            <textarea
              value={review}
              onChange={(e) => setReview(e.target.value)}
              rows={3}
              placeholder="분위기, 맛, 다음에 또 올지…"
              className={`${inputClass} resize-none`}
            />
          </Card>
        </>
      )}

      {error && <p className="px-2 text-sm text-brand-600">{error}</p>}

      {visited ? (
        <Button size="lg" disabled={pending} onClick={() =>
            run(async () => {
              uploads.start();
              try {
                const res = await recordVisit({ id, visited_on: date, review, photos, base });
                // 지워진 위시였으면 서버가 사진을 이미 정리했어요
                uploads.done(true);
                return res;
              } catch (e) {
                uploads.done(false);
                throw e;
              }
            })
          }>
          {pending ? "저장 중…" : `${words.yes} 저장하기`}
        </Button>
      ) : (
        initial.done && (
          <Button
            size="lg"
            variant="soft"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const fd = new FormData();
                fd.set("id", id);
                await unvisitWish(fd);
              })
            }
          >
            {pending ? "바꾸는 중…" : words.undo}
          </Button>
        )
      )}
    </div>
  );
}
