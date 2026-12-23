"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookHeart, MapPinned, Pin, Trash2 } from "lucide-react";
import { deleteNote, markNote, moveNoteToDiary, updateNote } from "@/app/actions";
import { KindChips, LabelPicker } from "@/components/note-fields";
import { MoveToWish } from "@/components/note-move";
import { NoteSheet } from "@/components/note-sheet";
import { Button, cx, inputClass } from "@/components/ui";
import { NOTE_MAX, canMoveToDiary, canMoveToWish, isNoteKind, type KindItem, type NoteKind, type PartnerNote } from "@/lib/notes";

type Props = {
  note: PartnerNote;
  kinds: KindItem[];
  userId: string;
  partnerName: string;
  onClose: (done?: string) => void;
};

/** 노트 하나를 크게 보고 고치거나, 위시·일기로 옮기는 창. 다 한 일을 알려 줄 말이 있으면 onClose로 넘겨요. */
export function NoteEditor({ note, kinds, userId, partnerName, onClose }: Props) {
  const router = useRouter();
  const draftKey = `note-draft:${userId}:${note.id}`;
  // 고치다 만 글이 이 기기에 있고, 그 사이 다른 기기에서 고치지 않았으면 이어서 써요
  const [first] = useState(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d && d.base === note.updated_at && isNoteKind(d.kind) && typeof d.content === "string")
        return { kind: d.kind as NoteKind, label: String(d.label ?? ""), content: d.content as string };
    } catch {}
    return { kind: note.kind, label: note.label ?? "", content: note.content };
  });
  const [kind, setKind] = useState<NoteKind>(first.kind);
  const [label, setLabel] = useState(first.label);
  const [content, setContent] = useState(first.content);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState<"delete" | "close" | "diary" | null>(null);
  const [toWish, setToWish] = useState(false);

  const changed = kind !== note.kind || content !== note.content || (kind === "info" && label !== (note.label ?? ""));

  useEffect(() => {
    try {
      if (changed) localStorage.setItem(draftKey, JSON.stringify({ base: note.updated_at, kind, label, content }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [changed, draftKey, note.updated_at, kind, label, content]);

  const finish = (done?: string) => {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    onClose(done);
  };
  const close = () => {
    if (pending) return;
    if (changed && armed !== "close") setArmed("close");
    else finish();
  };

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(null), armed === "diary" ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const run = (work: () => Promise<{ ok: boolean; reason?: string }>, done?: string) => {
    setError(null);
    start(async () => {
      const res = await work().catch(() => ({ ok: false, reason: "failed" }));
      if (res.ok) finish(done);
      else if (res.reason === "gone") setError("이미 지웠거나 옮긴 노트예요. 필요하면 글을 복사해 두세요.");
      else if (res.reason === "stale") setError("다른 기기에서 먼저 고쳤어요. 글을 복사해 두고 창을 닫았다 다시 열어 주세요.");
      else setError("저장하지 못했어요. 적은 건 그대로 있어요.");
    });
  };

  const toDiary = () =>
    run(async () => {
      const res = await moveNoteToDiary(note.id, note.updated_at);
      if (res.ok && res.diaryId) router.push(`/diary/new?draft=${res.diaryId}`);
      return res;
    });

  if (toWish)
    return (
      <NoteSheet title="위시로 옮기기" onClose={close} closeOnBackdrop={false}>
        <MoveToWish note={note} partnerName={partnerName} pending={pending} run={(work) => run(work, "위시로 옮겼어요")} onBack={() => (setError(null), setToWish(false))} />
        {error && (
          <p role="alert" className="text-sm font-semibold text-brand-600">
            {error}
          </p>
        )}
      </NoteSheet>
    );

  const moves = !changed && (canMoveToWish(note.kind) || canMoveToDiary(note.kind));
  const moveClass =
    "flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-brand-50/70 py-2.5 text-[13px] font-semibold text-stone-600 disabled:opacity-50";

  return (
    <NoteSheet
      title="노트 고치기"
      onClose={close}
      closeOnBackdrop={!changed}
      action={
        <button
          type="button"
          disabled={pending || changed}
          onClick={() => run(() => markNote(note.id, { pinned: !note.pinned }))}
          className={cx(
            "flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold disabled:opacity-40",
            note.pinned ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-brand-600",
          )}
        >
          <Pin className="size-3.5" /> {note.pinned ? "고정 풀기" : "맨 위 고정"}
        </button>
      }
    >
      {armed === "close" && <p className="text-xs font-semibold text-brand-600">고친 내용이 저장되지 않았어요. 버리려면 X를 한 번 더 눌러 주세요.</p>}
      <KindChips kinds={kinds} value={kind} onChange={setKind} />
      {kind === "info" && <LabelPicker value={label} onChange={setLabel} />}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={note.kind === "letter" ? 8 : 3}
        maxLength={NOTE_MAX}
        aria-label="노트 내용"
        className={cx(inputClass, "field-sizing-content max-h-[45dvh] shrink-0 resize-none leading-6")}
      />
      {error && (
        <p role="alert" className="text-sm font-semibold text-brand-600">
          {error}
        </p>
      )}
      {moves && (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            {canMoveToWish(note.kind) && (
              <button type="button" disabled={pending} onClick={() => setToWish(true)} className={moveClass}>
                <MapPinned className="size-4" /> 위시로 옮기기
              </button>
            )}
            {canMoveToDiary(note.kind) && (
              <button
                type="button"
                disabled={pending}
                onClick={() => (armed === "diary" ? toDiary() : setArmed("diary"))}
                className={cx(moveClass, armed === "diary" && "!bg-brand-500 !text-onbrand")}
              >
                <BookHeart className="size-4" /> {armed === "diary" ? "한 번 더 누르면 옮겨요" : "일기로 옮기기"}
              </button>
            )}
          </div>
          {armed === "diary" && <p className="text-xs leading-5 text-stone-500">노트에서 없어지고 쓰던 일기로 열려요. 일기를 올리기 전에는 {partnerName}에게 보이지 않아요.</p>}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          className={cx(armed === "delete" && "!text-brand-600")}
          onClick={() => (armed === "delete" ? run(() => deleteNote(note.id)) : setArmed("delete"))}
        >
          <Trash2 className="size-4" /> {armed === "delete" ? "정말 삭제?" : "삭제"}
        </Button>
        <Button size="sm" disabled={pending || !changed || !content.trim()} onClick={() => run(() => updateNote(note.id, note.updated_at, { kind, label, content }))}>
          {pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}
