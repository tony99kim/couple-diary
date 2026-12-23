"use client";

import { useState, useTransition } from "react";
import { addFeedback } from "@/app/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { useUnsavedUploads } from "@/lib/unsaved-uploads";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { FEEDBACK_KIND_LABELS } from "@/lib/feedback";


/** 의견 쓰기: 종류 고르고, 적고, 필요하면 화면 캡처를 붙여요 */
export function FeedbackForm({ partnerName }: { partnerName: string }) {
  const [kind, setKind] = useState<keyof typeof FEEDBACK_KIND_LABELS>("idea");
  const [content, setContent] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const uploads = useUnsavedUploads([]);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const send = () =>
    start(async () => {
      uploads.start();
      try {
        await addFeedback({ kind, content, photos });
        uploads.done(true);
        setContent("");
        setPhotos([]);
        setMsg({ ok: true, text: `보냈어요! ${partnerName}에게 알림이 갔어요 💌` });
      } catch {
        uploads.done(false);
        setMsg({ ok: false, text: "보내지 못했어요. 다시 시도해 주세요." });
      }
    });

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(FEEDBACK_KIND_LABELS) as (keyof typeof FEEDBACK_KIND_LABELS)[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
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
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          setMsg(null);
        }}
        rows={4}
        maxLength={2000}
        placeholder={
          kind === "idea" ? "이런 게 있으면 좋겠어요…" : kind === "bug" ? "어느 화면에서 뭐가 불편했는지 적어 주세요" : "써 보니 어땠는지 편하게 남겨 주세요"
        }
        className={`${inputClass} resize-none`}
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
      {msg && <p className={cx("px-1 text-sm", msg.ok ? "text-stone-500" : "text-brand-600")}>{msg.text}</p>}
      <Button size="lg" disabled={pending || uploading || !content.trim()} onClick={send}>
        {pending ? "보내는 중…" : uploading ? "사진 올리는 중…" : "💌 보내기"}
      </Button>
    </Card>
  );
}
