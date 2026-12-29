"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { recordVisit, unvisitWish } from "@/app/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { mergePhotos } from "@/lib/visit";
import { useUnsavedUploads } from "@/lib/unsaved-uploads";
import { MAX } from "@/lib/limits";
import { grow } from "@/lib/grow";
import { useBottomBar } from "@/lib/bottom-bar";
import type { WishKindMeta } from "@/lib/wish";
import { dropKept, readKept, writeKept } from "@/lib/kept-text";
import { Button, Card, cx, inputClass } from "@/components/ui";

type Visit = { done: boolean; visited_on: string | null; review: string | null; photos: string[]; rating: number | null; again: boolean };

/** 이 기기에 보관하는 쓰던 기록 (사진은 빼요). base는 쓰기 시작할 때 저장돼 있던 값이에요. */
type Writing = Pick<Visit, "review" | "rating" | "again"> & { date: string };
type KeptVisit = { mine: Writing; base: Writing };

type Props = {
  id: string;
  meta: WishKindMeta;
  today: string;
  initial: Visit;
  /** 위쪽 칸에 같이 넣을 것 (메모, 링크, 일정 버튼) */
  children?: ReactNode;
  /** 기록 칸이 닫혀 있을 때만 아래에 보여 줄 것 */
  below?: ReactNode;
};

/** 자세히 보기의 큰 칸. "다녀왔어요"를 누르면 아래에 날짜·사진·후기 칸이 열리고, 저장한 뒤에는 거기서 취소해요. */
export function VisitForm({ id, meta, today, initial, children, below }: Props) {
  const words = {
    yes: meta.done,
    when: meta.trip ? "언제 갔어요?" : `언제 ${meta.done}?`,
    again: `또 ${meta.want} 싶어요`,
  };
  const [visited, setVisited] = useState(initial.done);
  const [date, setDate] = useState(initial.visited_on ?? today);
  const [review, setReview] = useState(initial.review ?? "");
  const [photos, setPhotos] = useState<string[]>(initial.photos);
  const [rating, setRating] = useState<number | null>(initial.rating);
  const [again, setAgain] = useState(initial.again);
  const [uploading, setUploading] = useState(false);
  const uploads = useUnsavedUploads(initial.photos);
  // 화면을 열었을 때 값. 저장할 때 같이 보내서, 그 사이 상대가 바꾼 사진·후기를 지우지 않게 해요.
  const [base, setBase] = useState<Visit>(initial);
  // 화면을 열어 둔 사이 상대가 기록을 저장하면: 내가 안 건드린 칸만 새 값으로 바꾸고, 쓰던 건 그대로 둬요.
  const [seen, setSeen] = useState(initial);
  if (JSON.stringify(seen) !== JSON.stringify(initial)) {
    setSeen(initial);
    if (visited === base.done) setVisited(initial.done);
    if (date === (base.visited_on ?? today)) setDate(initial.visited_on ?? today);
    if (rating === base.rating) setRating(initial.rating);
    if (again === base.again) setAgain(initial.again);
    setPhotos(mergePhotos(base.photos, photos, initial.photos));
    // 둘 다 후기를 썼으면 base를 그대로 둬서, 저장할 때 서버가 두 글을 합쳐요
    const reviewMine = review.trim() !== (base.review ?? "").trim();
    if (!reviewMine) setReview(initial.review ?? "");
    setBase({ ...initial, review: reviewMine ? base.review : initial.review });
  }

  const keptKey = `visit:${id}`;
  const ready = useRef(false);
  useEffect(() => {
    const kept = readKept<KeptVisit>(keptKey);
    if (!kept) return;
    const { mine, base: was } = kept;
    /* eslint-disable react-hooks/set-state-in-effect -- 처음 열 때 한 번만 되살려요 */
    setVisited(true);
    if (mine.date !== was.date) setDate(mine.date);
    if (mine.rating !== was.rating) setRating(mine.rating);
    if (mine.again !== was.again) setAgain(mine.again);
    if (mine.review !== was.review && mine.review !== (initial.review ?? "")) {
      setReview(mine.review ?? "");
      // 그사이 상대가 후기를 남겼으면 저장할 때 서버가 두 글을 합쳐요
      setBase((b) => ({ ...b, review: was.review || null }));
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 열 때 한 번만
  }, [keptKey]);
  useEffect(() => {
    // 첫 화면의 빈 칸이 보관해 둔 글을 지우지 않게 한 번 건너뛰어요
    if (!ready.current) {
      ready.current = true;
      return;
    }
    const mine: Writing = { review, date, rating, again };
    const was: Writing = { review: base.review ?? "", date: base.visited_on ?? today, rating: base.rating, again: base.again };
    if (visited && JSON.stringify(mine) !== JSON.stringify(was)) writeKept(keptKey, { mine, base: was } satisfies KeptVisit);
    else dropKept(keptKey);
  }, [keptKey, visited, review, date, rating, again, base, today]);

  const theirReview = initial.review && initial.review !== base.review ? initial.review : null;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // 새로 남기거나 고친 것이 있을 때만 저장 버튼이 아래에 떠 있어요. 보기만 할 때는 제자리에 있어요.
  const changed =
    review !== (base.review ?? "") || date !== (base.visited_on ?? today) || rating !== base.rating || again !== base.again || JSON.stringify(photos) !== JSON.stringify(base.photos);
  const floating = visited && (!initial.done || changed);
  useBottomBar(floating);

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
    <>
      {(children || !visited) && (
        <Card className="flex flex-col gap-3">
          {children}
          {!visited && (
            <Button type="button" size="lg" onClick={() => setVisited(true)}>
              {words.yes}
            </Button>
          )}
        </Card>
      )}

      {visited && (
        <Card className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[15px] font-bold text-stone-800">✅ {words.yes}</p>
            {initial.done ? (
              <Button
                type="button"
                size="sm"
                variant="neutral"
                disabled={pending || uploading}
                onClick={() =>
                  run(async () => {
                    const fd = new FormData();
                    fd.set("id", id);
                    await unvisitWish(fd);
                  })
                }
              >
                {words.yes} 취소
              </Button>
            ) : (
              <Button type="button" size="sm" variant="neutral" disabled={pending || uploading} onClick={() => setVisited(false)}>
                닫기
              </Button>
            )}
          </div>
          <label className="flex items-center gap-3">
            <span className="shrink-0 text-sm font-semibold text-stone-600">{words.when}</span>
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
            <div className="-ml-0.5 flex" role="radiogroup" aria-label="별점">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n}점`}
                  onClick={() => setRating(rating === n ? null : n)}
                  className={cx("px-0.5 text-[26px] leading-none transition active:scale-90", rating && n <= rating ? "text-amber-400" : "text-stone-200")}
                >
                  ★
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={again}
              onClick={() => setAgain(!again)}
              className={cx(
                "whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-[0.98]",
                again ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-brand-600",
              )}
            >
              🔁 {words.again}
              {again && " ✓"}
            </button>
          </div>
          <PhotoPicker
            value={photos}
            onChange={(next) => {
              uploads.track(next);
              setPhotos(next);
            }}
            onBusy={setUploading}
          />
          <div>
            <textarea
              aria-label="한 줄 후기"
              ref={(el) => grow(el)}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              maxLength={MAX.review}
              placeholder={meta.area ? "한 줄 후기: 분위기, 맛, 다음에 또 올지…" : `한 줄 후기: 어땠는지, 또 ${meta.want} 싶은지…`}
              className={`${inputClass} field-sizing-content min-h-24 scroll-mb-44 resize-none`}
            />
            {theirReview && (
              <p role="status" className="mt-2 whitespace-pre-wrap rounded-2xl bg-brand-50 px-4 py-3 text-sm text-stone-600">
                <span className="font-semibold text-brand-600">그사이 먼저 저장된 후기가 있어요. 저장하면 둘 다 남아요.</span>
                {"\n"}
                {theirReview}
              </p>
            )}
          </div>
          <Button
            size="lg"
            className={cx(floating && "sticky bottom-24 z-10")}
            disabled={pending || uploading}
            onClick={() =>
              run(async () => {
                uploads.start();
                try {
                  const res = await recordVisit({ id, visited_on: date, review, photos, rating, again, base: { ...base, visited_on: base.visited_on ?? today } });
                  // 지워진 위시였으면 서버가 사진을 이미 정리했어요
                  uploads.done(true);
                  return res;
                } catch (e) {
                  uploads.done(false);
                  // 잘 저장되면 목록으로 넘어가는 신호가 여기로 와요
                  try {
                    unstable_rethrow(e);
                  } catch {
                    dropKept(keptKey);
                  }
                  throw e;
                }
              })
            }
          >
            {pending ? "저장 중…" : uploading ? "사진 올리는 중…" : `${words.yes} 저장하기`}
          </Button>
        </Card>
      )}

      {error && <p role="alert" className="px-2 text-sm text-danger-600">{error}</p>}
      {!visited && below}
    </>
  );
}
