"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookHeart, MapPinned, MessageCircle, Pin } from "lucide-react";
import { addDotLines, deleteNote, markNote, moveNoteToDiary, updateNote } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { KindChips, LabelPicker, ShowSwitch } from "@/components/note-fields";
import { MoveToWish } from "@/components/note-move";
import { NoteSheet } from "@/components/note-sheet";
import { Button, cx, inputClass } from "@/components/ui";
import { dotText } from "@/lib/dot";
import { josa } from "@/lib/josa";
import { NOTE_ANSWERS, NOTE_MAX, asksYesNo, canMoveToDiary, canMoveToWish, isNoteKind, isSayingKind, type KindItem, type NoteKind, type PartnerNote } from "@/lib/notes";

type Props = {
  note: PartnerNote;
  kinds: KindItem[];
  userId: string;
  partnerName: string;
  /** 연결한 상대가 있는지 */
  linked: boolean;
  /** 캐릭터가 이미 말하는 유행어. 캐릭터가 없으면 null */
  spoken: string[] | null;
  onClose: (done?: string) => void;
};

/** 노트 하나를 크게 보고 고치거나, 위시·일기로 옮기는 창. 다 한 일을 알려 줄 말이 있으면 onClose로 넘겨요. */
export function NoteEditor({ note, kinds, userId, partnerName, linked, spoken, onClose }: Props) {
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
  const [wantShow, setShow] = useState(note.shown);
  const show = linked && wantShow;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState<"close" | "diary" | null>(null);
  const [toWish, setToWish] = useState(false);

  // 제목이 있는 노트는 다른 형식의 분류에 있어도 제목을 보고 고칠 수 있어요
  const labeled = !!note.label || !!label || kinds.find((k) => k.key === kind)?.form === "label";
  const edited = kind !== note.kind || content !== note.content || label !== (note.label ?? "");
  const changed = edited || show !== note.shown;

  useEffect(() => {
    try {
      if (edited) localStorage.setItem(draftKey, JSON.stringify({ base: note.updated_at, kind, label, content }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [edited, draftKey, note.updated_at, kind, label, content]);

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
      else if (res.reason === "full") setError("캐릭터 유행어가 꽉 찼어요. ‘캐릭터 꾸미기’에서 안 쓰는 유행어를 먼저 지워 주세요.");
      else if (res.reason === "stale") setError("다른 기기에서 먼저 수정했어요. 글을 복사해 두고 창을 닫았다 다시 열어 주세요.");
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
          <p role="alert" className="text-sm font-semibold text-danger-600">
            {error}
          </p>
        )}
      </NoteSheet>
    );

  const hint =
    show && edited && note.shown && note.answer
      ? `글을 바꾸면 ${partnerName}의 답은 지워지고, 바뀐 글에 다시 답할 수 있어요.`
      : show && !note.shown
        ? `${josa(partnerName, "이/가")} 이 글을 보고 ${asksYesNo(kind) ? "맞아 / 아니야로 답할" : "한 줄을 남길"} 수 있어요. 언제든 나만 보기로 돌릴 수 있어요.`
        : !show && note.shown
          ? `${partnerName}의 화면에서 사라져요. 이미 봤을 수는 있어요.`
          : null;
  const save = () =>
    run(
      () => updateNote(note.id, note.updated_at, { kind, label, content, ...(show !== note.shown && { show }) }),
      show === note.shown ? undefined : show ? `${partnerName}에게 보여줬어요` : "나만 보기로 돌렸어요",
    );
  const moves = !changed && (canMoveToWish(note.kind) || canMoveToDiary(note.kind));
  const line = dotText(note.content);
  const said = !!line && !!spoken?.includes(line);
  const say = () => run(async () => ((await addDotLines([note.content], "both")).full ? { ok: false, reason: "full" } : { ok: true }), "캐릭터에게 보냈어요");
  const moveClass =
    "flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-brand-50/70 py-2.5 text-[13px] font-semibold text-stone-600 disabled:opacity-50";

  return (
    <NoteSheet
      title="노트"
      onClose={close}
      closeOnBackdrop={!changed}
      action={
        <button
          type="button"
          disabled={pending || changed}
          onClick={() => run(() => markNote(note.id, { pinned: !note.pinned }))}
          aria-label={note.pinned ? "고정 풀기" : "맨 위 고정"}
          className={cx("flex size-9 items-center justify-center rounded-full disabled:opacity-40", note.pinned ? "bg-brand-500 text-onbrand" : "bg-stone-100 text-stone-500")}
        >
          <Pin className="size-4" />
        </button>
      }
    >
      {armed === "close" && <p className="text-xs font-semibold text-danger-600">수정한 내용이 저장되지 않았어요. 버리려면 X를 한 번 더 눌러 주세요.</p>}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={note.kind === "letter" ? 8 : 2}
        maxLength={NOTE_MAX}
        aria-label="노트 내용"
        className={cx(inputClass, "field-sizing-content max-h-[45dvh] shrink-0 resize-none leading-6")}
      />
      <KindChips kinds={kinds} value={kind} onChange={setKind} />
      {labeled && <LabelPicker value={label} onChange={setLabel} />}
      {linked && <ShowSwitch on={show} partnerName={partnerName} onChange={setShow} />}
      {show && note.shown && !edited && note.answer && (
        <p className="shrink-0 rounded-2xl bg-brand-50 px-3.5 py-2.5 text-sm leading-6 text-stone-700">
          <span className="block font-bold text-brand-600">
            {partnerName} {NOTE_ANSWERS[note.answer.answer].emoji} {NOTE_ANSWERS[note.answer.answer].label}
          </span>
          {note.answer.memo && <span className="block break-words">{note.answer.memo}</span>}
        </p>
      )}
      {hint && <p className="-mt-1 break-keep text-xs leading-5 text-stone-500">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}
      {spoken && line && isSayingKind(kinds.find((k) => k.key === note.kind)) && !changed && (
        <div className="flex flex-col gap-1.5">
          <button type="button" disabled={pending || said} onClick={say} className={cx(moveClass, "flex-none")}>
            <MessageCircle className="size-4" /> {said ? "캐릭터가 말하는 유행어예요" : "캐릭터 유행어로 보내기"}
          </button>
          {!said && <p className="px-1 text-xs text-stone-500">홈에서 캐릭터가 말해서 둘 다 보여요. 노트는 그대로 남아요.</p>}
        </div>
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
        <ConfirmDelete look="icon" label="노트 삭제" disabled={pending} title="이 노트를 삭제할까요?" desc={note.shown ? `${partnerName}의 화면에서도 사라지고, 되돌릴 수 없어요.` : "지운 노트는 되돌릴 수 없어요."} onConfirm={() => run(() => deleteNote(note.id))} />
        <Button size="sm" disabled={pending || !changed || !content.trim()} onClick={save}>
          {pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}
