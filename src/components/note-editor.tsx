"use client";

import { useEffect, useState, useTransition } from "react";
import { Pin, Trash2, X } from "lucide-react";
import { deleteNote, markNote, updateNote } from "@/app/actions";
import { KindChips, LabelPicker } from "@/components/note-fields";
import { Button, cx, inputClass } from "@/components/ui";
import { NOTE_MAX, isNoteKind, type NoteKind, type PartnerNote } from "@/lib/notes";

/** 노트 하나를 크게 보고 고치는 창 */
export function NoteEditor({ note, userId, onClose }: { note: PartnerNote; userId: string; onClose: () => void }) {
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
  const [armed, setArmed] = useState<"delete" | "close" | null>(null);

  const changed = kind !== note.kind || content !== note.content || (kind === "info" && label !== (note.label ?? ""));

  useEffect(() => {
    try {
      if (changed) localStorage.setItem(draftKey, JSON.stringify({ base: note.updated_at, kind, label, content }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [changed, draftKey, note.updated_at, kind, label, content]);

  const finish = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    onClose();
  };
  const close = () => {
    if (pending) return;
    if (changed && armed !== "close") setArmed("close");
    else finish();
  };

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(null), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const run = (work: () => Promise<{ ok: boolean; reason?: string }>) => {
    setError(null);
    start(async () => {
      const res = await work().catch(() => ({ ok: false, reason: "failed" }));
      if (res.ok) finish();
      else if (res.reason === "gone") setError("다른 기기에서 지운 노트예요. 필요하면 글을 복사해 두세요.");
      else if (res.reason === "stale") setError("다른 기기에서 먼저 고쳤어요. 글을 복사해 두고 창을 닫았다 다시 열어 주세요.");
      else setError("저장하지 못했어요. 적은 건 그대로 있어요.");
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] md:items-center"
      onClick={() => !changed && close()}
      onKeyDown={(e) => e.key === "Escape" && close()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="노트 고치기"
        className="flex max-h-[85dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-[28px] bg-white p-5 shadow-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-[15px] font-bold text-stone-800">노트 고치기</h2>
          <button
            type="button"
            disabled={pending || changed}
            onClick={() => run(() => markNote(note.id, { pinned: !note.pinned }))}
            className={cx("flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold disabled:opacity-40", note.pinned ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-brand-600")}
          >
            <Pin className="size-3.5" /> {note.pinned ? "고정 풀기" : "맨 위 고정"}
          </button>
          <button type="button" aria-label="닫기" onClick={close} className="flex size-9 items-center justify-center rounded-full bg-stone-100 text-stone-500">
            <X className="size-4" strokeWidth={2.5} />
          </button>
        </div>
        {armed === "close" && <p className="text-xs font-semibold text-brand-600">고친 내용이 저장되지 않았어요. 버리려면 X를 한 번 더 눌러 주세요.</p>}
        <KindChips value={kind} onChange={setKind} />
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
      </div>
    </div>
  );
}
