"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { recordVisit, unvisitWish } from "@/app/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { mergePhotos } from "@/lib/visit";
import { useUnsavedUploads } from "@/lib/unsaved-uploads";
import { MAX } from "@/lib/limits";
import { grow } from "@/lib/grow";
import { useBottomBar } from "@/lib/bottom-bar";
import { dropKept, readKept, writeKept } from "@/lib/kept-text";
import { Button, Card, cx, inputClass } from "@/components/ui";

type Visit = { done: boolean; visited_on: string | null; review: string | null; photos: string[]; rating: number | null; again: boolean };

/** 이 기기에 보관하는 쓰던 기록 (사진은 빼요). base는 쓰기 시작할 때 저장돼 있던 값이에요. */
type Writing = Pick<Visit, "review" | "rating" | "again"> & { date: string };
type KeptVisit = { mine: Writing; base: Writing };

type Props = {
  id: string;
  kind: string;
  today: string;
  initial: Visit;
};

/** 방문 상태: 처음엔 "아직 안 가봤어요", 다녀오면 날짜·사진·후기를 남겨요 */
export function VisitForm({ id, kind, today, initial }: Props) {
  const words =
    kind === "food"
      ? { not: "아직 안 먹어봤어요", yes: "먹었어요", when: "언제 먹었어요?", undo: "안 먹어본 걸로 바꾸기", again: "또 먹고 싶어요" }
      : kind !== "place"
        ? { not: "아직 안 했어요", yes: "했어요", when: "언제 했어요?", undo: "안 한 걸로 바꾸기", again: "또 하고 싶어요" }
        : { not: "아직 안 가봤어요", yes: "다녀왔어요", when: "언제 갔어요?", undo: "안 가본 걸로 바꾸기", again: "또 가고 싶어요" };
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
    <div className="flex flex-col gap-4">
      <Card>
        <p className="mb-3 text-sm font-semibold text-stone-600">{kind === "place" || kind === "food" ? "방문 여부" : "해 봤나요?"}</p>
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
            {kind === "place" || kind === "food" ? "다녀오면" : "하고 나면"} &lsquo;{words.yes}&rsquo;를 눌러 날짜와 사진을 남길 수 있어요.
          </p>
        )}
      </Card>

      {visited && (
        <>
          <Card>
            <p className="mb-2 text-sm font-semibold text-stone-600">{words.when}</p>
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Card>
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-stone-600">별점 (선택)</p>
              <div className="flex" role="radiogroup" aria-label="별점">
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
            </div>
            <button
              type="button"
              aria-pressed={again}
              onClick={() => setAgain(!again)}
              className={cx(
                "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full py-2.5 text-sm font-semibold transition active:scale-[0.98]",
                again ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-brand-600",
              )}
            >
              🔁 {words.again}
              {again && " ✓"}
            </button>
          </Card>
          <Card>
            <p className="mb-2 text-sm font-semibold text-stone-600">사진 (선택)</p>
            <PhotoPicker
              value={photos}
              onChange={(next) => {
                uploads.track(next);
                setPhotos(next);
              }}
              onBusy={setUploading}
            />
          </Card>
          <Card>
            <p className="mb-2 text-sm font-semibold text-stone-600">한 줄 후기 (선택)</p>
            <textarea
              ref={(el) => grow(el)}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              maxLength={MAX.review}
              placeholder={kind === "place" || kind === "food" ? "분위기, 맛, 다음에 또 올지…" : "어땠는지, 또 하고 싶은지…"}
              className={`${inputClass} field-sizing-content min-h-24 scroll-mb-44 resize-none`}
            />
            {theirReview && (
              <p role="status" className="mt-2 whitespace-pre-wrap rounded-2xl bg-brand-50 px-4 py-3 text-sm text-stone-600">
                <span className="font-semibold text-brand-600">그사이 먼저 저장된 후기가 있어요. 저장하면 둘 다 남아요.</span>
                {"\n"}
                {theirReview}
              </p>
            )}
          </Card>
        </>
      )}

      {error && <p className="px-2 text-sm text-danger-600">{error}</p>}

      {visited ? (
        <Button size="lg" className={cx(floating && "sticky bottom-24 z-10")} disabled={pending || uploading} onClick={() =>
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
          }>
          {pending ? "저장 중…" : uploading ? "사진 올리는 중…" : `${words.yes} 저장하기`}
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
