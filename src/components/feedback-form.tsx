"use client";

import { useEffect, useState, useTransition } from "react";
import { addFeedback } from "@/app/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { useUnsavedUploads } from "@/lib/unsaved-uploads";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { FEEDBACK_KIND_LABELS } from "@/lib/feedback";
import { grow } from "@/lib/grow";
import { dropKept, readKept, writeKept } from "@/lib/kept-text";

type Kind = keyof typeof FEEDBACK_KIND_LABELS;
const KEPT = "feedback";

/** 의견 쓰기: 종류 고르고, 적고, 필요하면 화면 캡처를 붙여요 */
export function FeedbackForm() {
  const [kind, setKind] = useState<Kind>("idea");
  const [content, setContent] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const uploads = useUnsavedUploads([]);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // 쓰다가 앱이 닫혀도 적던 글은 이 기기에 남아요 (사진은 빼요)
  useEffect(() => {
    const kept = readKept<{ kind: Kind; content: string }>(KEPT);
    if (!kept?.content || !(kept.kind in FEEDBACK_KIND_LABELS)) return;
    /* eslint-disable react-hooks/set-state-in-effect -- 처음 열 때 한 번만 되살려요 */
    setKind(kept.kind);
    setContent((now) => now || kept.content);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  const keep = (next: { kind: Kind; content: string }) => (next.content.trim() ? writeKept(KEPT, next) : dropKept(KEPT));

  const send = () =>
    start(async () => {
      uploads.start();
      try {
        await addFeedback({ kind, content, photos });
        uploads.done(true);
        dropKept(KEPT);
        setContent("");
        setPhotos([]);
        setMsg({ ok: true, text: "보냈어요! 반영하면 여기와 알림으로 알려 드릴게요 💌" });
      } catch {
        uploads.done(false);
        setMsg({ ok: false, text: "보내지 못했어요. 다시 시도해 주세요." });
      }
    });

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(FEEDBACK_KIND_LABELS) as Kind[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setKind(k);
              keep({ kind: k, content });
            }}
            className={cx(
              "whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition",
              kind === k ? "bg-ink text-onink" : "bg-brand-50/70 text-stone-500",
            )}
          >
            {FEEDBACK_KIND_LABELS[k]}
          </button>
        ))}
      </div>
      <textarea
        ref={(el) => grow(el)}
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          keep({ kind, content: e.target.value });
          setMsg(null);
        }}
        maxLength={2000}
        placeholder={
          kind === "idea" ? "이런 게 있으면 좋겠어요…" : kind === "bug" ? "어느 화면에서 뭐가 불편했는지 적어 주세요" : "써 보니 어땠는지 편하게 남겨 주세요"
        }
        className={`${inputClass} field-sizing-content min-h-28 resize-none`}
      />
      <div>
        <p className="mb-2 px-1 text-xs font-semibold text-stone-500">화면 캡처 (선택, 3장까지)</p>
        <PhotoPicker
          value={photos}
          onChange={(next) => {
            uploads.track(next);
            setPhotos(next);
          }}
          max={3}
          onBusy={setUploading}
        />
      </div>
      {msg && <p className={cx("px-1 text-sm", msg.ok ? "text-stone-500" : "text-danger-600")}>{msg.text}</p>}
      <Button size="lg" disabled={pending || uploading || !content.trim()} onClick={send}>
        {pending ? "보내는 중…" : uploading ? "사진 올리는 중…" : "💌 보내기"}
      </Button>
    </Card>
  );
}
