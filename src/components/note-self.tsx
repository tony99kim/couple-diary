"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Eye, Lock, Pin, Plus } from "lucide-react";
import { flushSync } from "react-dom";
import { addSelfNotes, deleteSelfNote, pinSelfNote, reorderSelfNotes, updateSelfNote, type NoteResult } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PREVIEW, PREVIEW_PILLS, applyOrder } from "@/components/note-book";
import { KindChips, LabelPicker } from "@/components/note-fields";
import { NoteLegend } from "@/components/note-legend";
import { NoteList } from "@/components/note-list";
import { NoteSheet } from "@/components/note-sheet";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { useBottomBar } from "@/lib/bottom-bar";
import { MAX } from "@/lib/limits";
import { NOTE_BATCH_MAX, isSharedKind, splitNote, type KindItem, type NoteKind, type PartnerNote, type SelfNote, type SharedKind } from "@/lib/notes";

type Props = { notes: SelfNote[]; kinds: KindItem[]; userId: string; partnerId: string | null; partnerName: string };

const WHY = {
  gone: "이미 지운 글이에요. 필요하면 글을 복사해 두세요.",
  stale: "다른 기기에서 먼저 바꿨어요. 글을 복사해 두고 창을 닫았다 다시 열어 주세요.",
  failed: "저장하지 못했어요. 적은 건 그대로 있으니 잠시 뒤 다시 눌러 주세요.",
  unshown: "글은 저장했지만 보여주지는 못했어요. 창을 닫았다 열어 다시 골라 주세요.",
};

const PLACEHOLDER: Record<SharedKind, string> = {
  like: "예: 평양냉면\n한 줄에 하나씩 적으면 따로 담겨요",
  dislike: "예: 고수\n한 줄에 하나씩 적으면 따로 담겨요",
  info: "예: 270",
  heart: "예: 서운하면 말이 없어져. 화난 게 아니라 정리하는 중이야.",
};

/** 서버에 맡기고, 안 되면 이유를 보여 줘요 */
function useRun(onDone: (toast: string) => void) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (work: () => Promise<NoteResult>, toast: string) => {
    setError(null);
    start(async () => {
      const res = await work().catch((): NoteResult => ({ ok: false, reason: "failed" }));
      if (res.ok) onDone(toast);
      else setError(WHY[res.reason ?? "failed"]);
    });
  };
  return { pending, error, setError, run };
}

type Draft = { kind: SharedKind; label: string; content: string; show: boolean };

/** 이 기기에 보관한 글. 예전 빈 종이에 쓰던 글(title)도 읽어요. */
function readDraft(raw: string | null): Draft | null {
  try {
    const d = JSON.parse(raw ?? "null");
    if (!d || typeof d.content !== "string") return null;
    return { kind: isSharedKind(d.kind) ? d.kind : "heart", label: String(d.label ?? d.title ?? ""), content: d.content, show: d.show !== false };
  } catch {
    return null;
  }
}

/** 나에 대해 적는 칸. 상대 칸과 같은 분류를 채우고, 줄마다 보여줄지 나만 볼지 골라요. */
export function NoteSelf({ notes, kinds: all, userId, partnerId, partnerName }: Props) {
  // 이름과 모양은 내가 정한 분류 그대로. 숨긴 분류도 여기서는 보여요. 체크 목록은 나에 대한 글에 안 맞아서 그냥 글로 보여요.
  const kinds = all.filter((k) => isSharedKind(k.key)).map((k) => ({ ...k, hidden: false, form: k.form === "check" ? ("text" as const) : k.form }));
  const formOf = (k: NoteKind) => kinds.find((x) => x.key === k)?.form ?? "text";
  const first = kinds.map((k) => k.key).find(isSharedKind) ?? "like";

  // 쓰다 만 글은 이 기기에만 보관해요 (로그아웃하면 지워져요)
  const draftKey = `note-draft:${userId}:me`;
  const [draft, setDraft] = useState<Draft>(() => readDraft(localStorage.getItem(draftKey)) ?? { kind: first, label: "", content: "", show: true });
  // 담길 노트의 번호. 글이 그대로면 다시 눌러도 같은 번호라 두 번 담기지 않아요.
  const ids = useRef<string[]>([]);
  const [writing, setWriting] = useState(false);
  const [editing, setEditing] = useState<SelfNote | null>(null);
  const [expanded, setExpanded] = useState<Set<NoteKind>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useBottomBar(true);

  const drafting = draft.content.trim().length > 0;
  useEffect(() => {
    try {
      if (draft.content.trim()) localStorage.setItem(draftKey, JSON.stringify(draft));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [draftKey, draft]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const add = useRun((done) => {
    ids.current = [];
    setDraft((d) => ({ ...d, label: "", content: "", show: true }));
    setWriting(false);
    setToast(done);
  });
  const change = (patch: Partial<Draft>) => {
    if ("content" in patch || "kind" in patch) ids.current = [];
    setDraft((d) => ({ ...d, ...patch }));
    add.setError(null);
  };
  const write = (kind: SharedKind) => {
    // 창을 띄운 뒤 같은 누름 안에서 바로 focus해야 휴대폰 키보드가 올라와요
    flushSync(() => {
      change({ kind });
      setToast(null);
      setWriting(true);
    });
    box.current?.focus({ preventScroll: true });
  };
  const form = formOf(draft.kind);
  const pieces = splitNote(form, draft.content).length;
  const tooMany = pieces > NOTE_BATCH_MAX;
  const show = !!partnerId && draft.show;
  const save = () => {
    if (ids.current.length !== pieces) ids.current = Array.from({ length: pieces }, () => crypto.randomUUID());
    const { kind, label, content } = draft;
    add.run(() => addSelfNotes(ids.current, { kind, label: form === "label" ? label : "", content, show, pill: form === "pill" }), show ? `${partnerName}에게 보여줬어요` : "나만 보게 담았어요");
  };

  // 옮긴 순서는 저장이 끝나기 전에도 바로 보여 줘요. 저장에 실패하면 원래 순서로 돌아가요.
  const [ordered, setOrdered] = useOptimistic(notes, applyOrder<SelfNote>);
  const [, startMove] = useTransition();
  const [moveFailed, setMoveFailed] = useState<NoteKind | null>(null);
  const move = (k: NoteKind, moved: string[], list: SelfNote[]) => {
    const order = [...moved, ...list.map((n) => n.id).filter((id) => !moved.includes(id))];
    setMoveFailed(null);
    startMove(async () => {
      setOrdered(order);
      const res = await reorderSelfNotes(order).catch(() => ({ ok: false }));
      if (!res.ok) setMoveFailed(k);
    });
  };

  const byId = new Map(notes.map((n) => [n.id, n]));
  const isShown = (n: SelfNote | undefined) => !!partnerId && n?.shared_with === partnerId;
  const acked = (n: PartnerNote) => {
    const s = byId.get(n.id);
    return s?.kind === "heart" && isShown(s) && s.seen_at ? <p className="mt-1 text-xs font-semibold text-brand-500">{partnerName}: 알겠어 💗</p> : null;
  };

  return (
    <>
      {partnerId ? (
        <NoteLegend open={`${partnerName}에게 보여요`} lock="나만 봐요" />
      ) : (
        <p className="-my-1 text-center text-xs font-semibold text-stone-500">🔒 지금은 나만 봐요. 상대와 연결하면 고른 것만 보여줄 수 있어요</p>
      )}

      {kinds.map(({ key: k, label, emoji, form: shape }) => {
        const list = ordered.filter((n) => n.kind === k);
        const limit = shape === "pill" ? PREVIEW_PILLS : PREVIEW;
        const open = expanded.has(k);
        return (
          <Card key={k} className={cx(list.length === 0 && "!py-3.5")}>
            <div className="flex items-center gap-2">
              <span className="text-lg">{emoji}</span>
              <h2 className="text-[15px] font-bold text-stone-800">{label}</h2>
              {list.length > 0 && <span className="text-xs font-semibold text-stone-400">{list.length}</span>}
              <button
                type="button"
                aria-label={`${label} 적기`}
                onClick={() => isSharedKind(k) && write(k)}
                className="ml-auto flex size-9 items-center justify-center rounded-full bg-brand-50 text-brand-500 active:scale-90"
              >
                <Plus className="size-4" strokeWidth={2.5} />
              </button>
            </div>
            {list.length > 0 && (
              <NoteList
                kind={`me-${k}`}
                form={shape}
                notes={open ? list : list.slice(0, limit)}
                sortable
                onOpen={(n) => setEditing(byId.get(n.id) ?? null)}
                onLift={() => setExpanded((e) => new Set(e).add(k))}
                onMove={(moved) => move(k, moved, list)}
                mark={(n) => (isShown(byId.get(n.id)) ? "open" : "lock")}
                foot={acked}
              />
            )}
            {moveFailed === k && (
              <p role="alert" className="mt-2 text-xs font-semibold text-danger-600">
                순서를 저장하지 못했어요. 다시 옮겨 주세요.
              </p>
            )}
            {!open && list.length > limit && (
              <button type="button" onClick={() => setExpanded((s) => new Set(s).add(k))} className="mt-2 w-full py-2 text-center text-sm font-semibold text-stone-400">
                {list.length - limit}개 더 보기
              </button>
            )}
          </Card>
        );
      })}

      {/* 하단 메뉴 바로 위, 본문 폭의 오른쪽 끝 */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-20 mx-auto flex max-w-md flex-col items-end gap-2 px-5 md:max-w-2xl md:px-8">
        <p role="status" className={cx("self-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-onink shadow-soft transition-opacity", !toast && "opacity-0")}>
          {toast}
        </p>
        <button
          type="button"
          aria-label={drafting ? "쓰던 글 이어 쓰기" : "나에 대해 적기"}
          onClick={() => write(draft.kind)}
          className="pointer-events-auto flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-full bg-brand-500 px-4 font-semibold text-onbrand shadow-[0_8px_20px_-6px_rgb(236_90_126/0.7)] active:scale-95"
        >
          <Plus className="size-6" strokeWidth={2.5} />
          {drafting && <span className="pr-1 text-sm">이어 쓰기</span>}
        </button>
      </div>

      {writing && (
        <NoteSheet title="나에 대해 적기" onClose={() => !add.pending && setWriting(false)}>
          <KindChips
            kinds={kinds}
            value={draft.kind}
            onChange={(k) => {
              if (isSharedKind(k)) change({ kind: k });
              box.current?.focus({ preventScroll: true });
            }}
          />
          {form === "label" && <LabelPicker value={draft.label} onChange={(label) => change({ label })} />}
          <textarea
            ref={box}
            value={draft.content}
            onChange={(e) => change({ content: e.target.value })}
            rows={3}
            maxLength={MAX.selfNote}
            aria-label="나에 대해 적기"
            placeholder={PLACEHOLDER[draft.kind]}
            className={cx(inputClass, "field-sizing-content max-h-[40dvh] shrink-0 resize-none leading-6")}
          />
          {partnerId && <ShowPicker show={draft.show} partnerName={partnerName} onChange={(v) => change({ show: v })} />}
          <div className="flex items-center justify-between gap-3">
            <p role={add.error ? "alert" : undefined} className={cx("min-w-0 text-xs", add.error ? "font-semibold text-danger-600" : "text-stone-400")}>
              {tooMany ? `한 번에 ${NOTE_BATCH_MAX}개까지 담을 수 있어요` : (add.error ?? (show ? "알림에는 내용이 나오지 않아요" : "나만 볼 수 있고 알림도 가지 않아요"))}
            </p>
            <Button size="sm" disabled={add.pending || pieces === 0 || tooMany} onClick={save}>
              {add.pending ? "담는 중…" : `${show ? "💌" : "🔒"} ${pieces > 1 ? `${pieces}개 ` : ""}${show ? "보여주기" : "나만 보게 담기"}`}
            </Button>
          </div>
        </NoteSheet>
      )}
      {editing && (
        <Edit
          key={editing.id}
          note={editing}
          kinds={kinds}
          shown={isShown(editing)}
          canShow={!!partnerId}
          userId={userId}
          partnerName={partnerName}
          onClose={(done) => {
            setEditing(null);
            if (done) setToast(done);
          }}
        />
      )}
    </>
  );
}

/** 보여주기와 나만 보기 중 하나 */
function ShowPicker({ show, partnerName, onChange }: { show: boolean; partnerName: string; onChange: (show: boolean) => void }) {
  const look = (on: boolean) =>
    cx("flex min-w-0 items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-[13px] font-semibold transition", on ? "bg-brand-100 text-brand-600 ring-2 ring-brand-300" : "bg-stone-100 text-stone-500");
  return (
    <div className="grid shrink-0 grid-cols-2 gap-1.5">
      <button type="button" aria-pressed={show} onClick={() => onChange(true)} className={look(show)}>
        <Eye className="size-4 shrink-0" /> <span className="truncate">{partnerName}에게 보여주기</span>
      </button>
      <button type="button" aria-pressed={!show} onClick={() => onChange(false)} className={look(!show)}>
        <Lock className="size-4 shrink-0" /> 나만 보기
      </button>
    </div>
  );
}

type EditProps = {
  note: SelfNote;
  kinds: KindItem[];
  shown: boolean;
  canShow: boolean;
  userId: string;
  partnerName: string;
  onClose: (done?: string) => void;
};

function Edit({ note, kinds, shown, canShow, userId, partnerName, onClose }: EditProps) {
  const draftKey = `note-draft:${userId}:me:${note.id}`;
  // 고치다 만 글이 이 기기에 있고, 그 사이 다른 기기에서 고치지 않았으면 이어서 써요
  const [page, setPage] = useState<Draft>(() => {
    const now: Draft = { kind: note.kind, label: note.label ?? "", content: note.content, show: shown };
    try {
      const raw = localStorage.getItem(draftKey);
      const kept = readDraft(raw);
      // 보여줄지는 창을 열 때마다 지금 상태에서 다시 골라요
      if (kept && JSON.parse(raw ?? "null").base === note.updated_at) return { ...kept, show: shown };
    } catch {}
    return now;
  });
  const [armed, setArmed] = useState(false);
  const { kind, label, content, show } = page;
  const edited = kind !== note.kind || label !== (note.label ?? "") || content !== note.content;
  const changed = edited || show !== shown;
  const labeled = !!note.label || !!label || kinds.find((k) => k.key === kind)?.form === "label";
  const forget = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
  };
  const { pending, error, setError, run } = useRun((done) => {
    forget();
    onClose(done);
  });
  const change = (patch: Partial<Draft>) => {
    setPage((p) => ({ ...p, ...patch }));
    setError(null);
  };
  useEffect(() => {
    try {
      if (edited) localStorage.setItem(draftKey, JSON.stringify({ base: note.updated_at, kind, label, content }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [edited, kind, label, content, draftKey, note.updated_at]);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  const close = () => {
    if (pending) return;
    if (changed && !armed) return setArmed(true);
    forget();
    onClose();
  };
  const done = show === shown ? "저장했어요" : show ? `${partnerName}에게 보여줬어요` : "나만 보기로 돌렸어요";
  return (
    <NoteSheet
      title="수정"
      onClose={close}
      closeOnBackdrop={!changed}
      action={
        <button
          type="button"
          disabled={pending || changed}
          onClick={() => run(() => pinSelfNote(note.id, !note.pinned), note.pinned ? "고정을 풀었어요" : "맨 위에 고정했어요")}
          className={cx("flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold disabled:opacity-40", note.pinned ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-brand-600")}
        >
          <Pin className="size-3.5" /> {note.pinned ? "고정 풀기" : "맨 위 고정"}
        </button>
      }
    >
      {armed && <p className="text-xs font-semibold text-danger-600">바꾼 내용이 저장되지 않았어요. 버리려면 X를 한 번 더 눌러 주세요.</p>}
      <KindChips kinds={kinds} value={kind} onChange={(k) => isSharedKind(k) && change({ kind: k })} />
      {labeled && <LabelPicker value={label} onChange={(v) => change({ label: v })} />}
      <textarea
        value={content}
        onChange={(e) => change({ content: e.target.value })}
        rows={3}
        maxLength={MAX.selfNote}
        aria-label="글 내용"
        className={cx(inputClass, "field-sizing-content max-h-[40dvh] shrink-0 resize-none leading-6")}
      />
      {canShow && <ShowPicker show={show} partnerName={partnerName} onChange={(v) => change({ show: v })} />}
      {shown && !show && <p className="break-keep text-xs leading-5 text-stone-500">{partnerName}의 화면에서 사라져요. 이미 봤을 수는 있어요.</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <ConfirmDelete
          disabled={pending}
          title="이 글을 삭제할까요?"
          desc={shown ? `${partnerName}의 화면에서도 사라지고, 되돌릴 수 없어요.` : "지운 글은 되돌릴 수 없어요."}
          onConfirm={() => run(() => deleteSelfNote(note.id), "삭제했어요")}
        />
        <Button size="sm" disabled={pending || !changed || !(content.trim() || label.trim())} onClick={() => run(() => updateSelfNote(note.id, note.updated_at, page), done)}>
          {pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}
