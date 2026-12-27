"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Lock, Plus, Send } from "lucide-react";
import { flushSync } from "react-dom";
import { addSelfNote, deleteSelfNote, shareSelfNote, unshareSelfNote, updateSelfNote, type NoteResult } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { NoteSheet } from "@/components/note-sheet";
import { NoteTitle } from "@/components/note-tabs";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { useBottomBar } from "@/lib/bottom-bar";
import { josa } from "@/lib/josa";
import { MAX } from "@/lib/limits";
import { SELF_STARTERS, withStarter, type SelfNote } from "@/lib/notes";

type Props = { notes: SelfNote[]; userId: string; partnerId: string | null; partnerName: string };

const WHY = {
  gone: "이미 지운 노트예요. 필요하면 글을 복사해 두세요.",
  stale: "다른 기기에서 먼저 바꿨어요. 창을 닫았다 다시 열어 주세요.",
  failed: "저장하지 못했어요. 적은 건 그대로 있으니 잠시 뒤 다시 눌러 주세요.",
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

/** 내가 적은 나. 처음에는 나만 보고, "알려주기"를 누른 것만 상대에게 보여요. */
export function NoteSelf({ notes, userId, partnerId, partnerName }: Props) {
  // 쓰다 만 글은 이 기기에만 보관해요 (로그아웃하면 지워져요). id는 담긴 노트의 번호가 돼서 두 번 담기지 않아요.
  const draftKey = `note-draft:${userId}:me`;
  const [draft, setDraft] = useState<{ id: string; content: string }>(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d && typeof d.id === "string" && typeof d.content === "string" && !notes.some((n) => n.id === d.id && n.content === d.content.trim())) return d;
    } catch {}
    return { id: crypto.randomUUID(), content: "" };
  });
  const [writing, setWriting] = useState(false);
  const [editing, setEditing] = useState<SelfNote | null>(null);
  const [telling, setTelling] = useState<SelfNote | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useBottomBar(true);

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
    setDraft({ id: crypto.randomUUID(), content: "" });
    setWriting(false);
    setToast(done);
  });
  const type = (content: string) => {
    setDraft((d) => ({ ...d, content: content.slice(0, MAX.selfNote) }));
    add.setError(null);
  };
  const focusEnd = () => {
    const el = box.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  };
  const write = (starter?: string) => {
    // 창을 띄운 뒤 같은 누름 안에서 바로 focus해야 휴대폰 키보드가 올라와요
    flushSync(() => {
      if (starter) type(withStarter(draft.content, starter));
      setToast(null);
      setWriting(true);
    });
    focusEnd();
  };
  const drafting = draft.content.trim().length > 0;
  const isShared = (n: SelfNote) => !!partnerId && n.shared_with === partnerId;

  return (
    <>
      <Card className="!p-4">
        <p className="break-keep text-[15px] font-bold text-stone-800">{partnerId ? `${josa(partnerName, "이/가")} 알아줬으면 하는 게 있나요?` : "나는 어떤 사람인가요?"}</p>
        <p className="mt-1 text-xs text-stone-400">자유롭게 적어도 되고, 눌러서 시작해도 돼요</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SELF_STARTERS.map((s) => (
            <button key={s} type="button" onClick={() => write(s)} className="rounded-full bg-brand-50 px-3 py-2 text-[13px] font-semibold text-brand-600 active:scale-[0.97]">
              {s.replace(/:$/, "")}…
            </button>
          ))}
        </div>
      </Card>

      <NoteTitle note={partnerId ? "알려준 것만 상대에게 보여요" : "🔒 나만 봐요"}>내가 적은 나</NoteTitle>
      {notes.length === 0 && <p className="py-4 text-center text-sm text-stone-400">아직 적은 게 없어요</p>}
      {notes.map((n) => (
        <Card key={n.id} className="!p-4">
          <button type="button" onClick={() => setEditing(n)} className="block w-full whitespace-pre-wrap break-words text-left text-[15px] leading-6 text-stone-800">
            {n.content}
          </button>
          <div className="mt-3 flex min-h-9 items-center justify-between gap-2">
            {isShared(n) ? (
              <span className="text-xs font-semibold text-brand-500">
                💌 {partnerName}에게 알려줬어요{n.seen_at && <span className="text-stone-400"> · {partnerName}: 알겠어 💗</span>}
              </span>
            ) : (
              <>
                <span className="flex items-center gap-1 text-xs font-semibold text-stone-400">
                  <Lock className="size-3.5" /> 나만 보기
                </span>
                {partnerId && (
                  <Button size="sm" variant="soft" onClick={() => setTelling(n)}>
                    <Send className="size-3.5" /> 알려주기
                  </Button>
                )}
              </>
            )}
          </div>
        </Card>
      ))}
      {!partnerId && notes.length > 0 && <p className="text-center text-xs text-stone-400">상대와 연결하면 고른 것만 알려줄 수 있어요</p>}

      {/* 하단 메뉴 바로 위, 본문 폭의 오른쪽 끝 */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-20 mx-auto flex max-w-md flex-col items-end gap-2 px-5 md:max-w-2xl md:px-8">
        <p role="status" className={cx("self-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-onink shadow-soft transition-opacity", !toast && "opacity-0")}>
          {toast}
        </p>
        <button
          type="button"
          aria-label={drafting ? "쓰던 글 이어 쓰기" : "나에 대해 적기"}
          onClick={() => write()}
          className="pointer-events-auto flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-full bg-brand-500 px-4 font-semibold text-onbrand shadow-[0_8px_20px_-6px_rgb(236_90_126/0.7)] active:scale-95"
        >
          <Plus className="size-6" strokeWidth={2.5} />
          {drafting && <span className="pr-1 text-sm">이어 쓰기</span>}
        </button>
      </div>

      {writing && (
        <NoteSheet title="나에 대해 적기" onClose={() => !add.pending && setWriting(false)}>
          <div className="flex flex-wrap gap-1.5">
            {SELF_STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={draft.content.startsWith(s)}
                onClick={() => {
                  flushSync(() => type(withStarter(draft.content, s)));
                  focusEnd();
                }}
                className={cx("rounded-full px-3 py-2 text-[13px] font-semibold transition", draft.content.startsWith(s) ? "bg-ink text-onink" : "bg-brand-50/70 text-stone-500")}
              >
                {s.replace(/:$/, "")}…
              </button>
            ))}
          </div>
          <textarea
            ref={box}
            value={draft.content}
            onChange={(e) => type(e.target.value)}
            rows={3}
            maxLength={MAX.selfNote}
            aria-label="나에 대해 적기"
            placeholder="예: 힘들 때는 그냥 안아주면 좋아"
            className={cx(inputClass, "field-sizing-content max-h-[40dvh] shrink-0 resize-none leading-6")}
          />
          <div className="flex items-center justify-between gap-3">
            <p role={add.error ? "alert" : undefined} className={cx("min-w-0 text-xs", add.error ? "font-semibold text-danger-600" : "text-stone-400")}>
              {add.error ?? (partnerId ? "🔒 먼저 나만 보기로 담겨요" : "🔒 나만 볼 수 있어요")}
            </p>
            <Button size="sm" disabled={add.pending || !drafting} onClick={() => add.run(() => addSelfNote(draft.id, draft.content), "담았어요")}>
              <Plus className="size-4" /> {add.pending ? "담는 중…" : "담기"}
            </Button>
          </div>
        </NoteSheet>
      )}
      {telling && <Tell note={telling} partnerName={partnerName} onClose={(done) => (setTelling(null), done && setToast(done))} />}
      {editing && (
        <Edit key={editing.id} note={editing} shared={isShared(editing)} userId={userId} partnerName={partnerName} onClose={(done) => (setEditing(null), done && setToast(done))} />
      )}
    </>
  );
}

function ErrorLine({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-danger-600">
      {children}
    </p>
  );
}

/** 알려주기 전에 무엇이 보이는지 한 번 더 보여 줘요 */
function Tell({ note, partnerName, onClose }: { note: SelfNote; partnerName: string; onClose: (done?: string) => void }) {
  const { pending, error, run } = useRun(onClose);
  return (
    <NoteSheet title={`${partnerName}에게 알려줄까요?`} onClose={() => !pending && onClose()}>
      <p className="max-h-[35dvh] shrink-0 overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-brand-50/60 px-4 py-3 text-[15px] leading-6 text-stone-800">{note.content}</p>
      <ul className="flex list-disc flex-col gap-1 break-keep pl-5 text-[13px] leading-5 text-stone-500">
        <li>{partnerName}의 ‘너’ 칸 맨 위에 보여요</li>
        <li>알림에는 내용 없이 ‘새로 알려준 게 있어요’만 떠요</li>
        <li>언제든 다시 나만 보기로 돌릴 수 있어요 (이미 읽었을 수는 있어요)</li>
      </ul>
      <ErrorLine>{error}</ErrorLine>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => onClose()}>
          나중에
        </Button>
        <Button size="sm" disabled={pending} onClick={() => run(() => shareSelfNote(note.id, note.updated_at), `${partnerName}에게 알려줬어요`)}>
          {pending ? "알려주는 중…" : "💌 알려주기"}
        </Button>
      </div>
    </NoteSheet>
  );
}

function Edit({ note, shared, userId, partnerName, onClose }: { note: SelfNote; shared: boolean; userId: string; partnerName: string; onClose: (done?: string) => void }) {
  const draftKey = `note-draft:${userId}:me:${note.id}`;
  // 고치다 만 글이 이 기기에 있고, 그 사이 다른 기기에서 고치지 않았으면 이어서 써요
  const [content, setContent] = useState(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d && d.base === note.updated_at && typeof d.content === "string") return d.content as string;
    } catch {}
    return note.content;
  });
  const [armed, setArmed] = useState(false);
  const changed = content !== note.content;
  const forget = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
  };
  const { pending, error, setError, run } = useRun((done) => {
    forget();
    onClose(done);
  });
  useEffect(() => {
    try {
      if (changed) localStorage.setItem(draftKey, JSON.stringify({ base: note.updated_at, content }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [changed, content, draftKey, note.updated_at]);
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
  return (
    <NoteSheet title="내 노트 수정" onClose={close} closeOnBackdrop={!changed}>
      {armed && <p className="text-xs font-semibold text-danger-600">수정한 내용이 저장되지 않았어요. 버리려면 X를 한 번 더 눌러 주세요.</p>}
      <textarea
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          setError(null);
        }}
        rows={3}
        maxLength={MAX.selfNote}
        aria-label="노트 내용"
        className={cx(inputClass, "field-sizing-content max-h-[45dvh] shrink-0 resize-none leading-6")}
      />
      {shared && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50/60 px-4 py-2.5">
          <p className="min-w-0 break-keep text-xs leading-5 text-stone-500">💌 {partnerName}에게 보이는 글이에요. 수정하면 바뀐 글이 보여요.</p>
          <button
            type="button"
            disabled={pending || changed}
            onClick={() => run(() => unshareSelfNote(note.id), "나만 보기로 돌렸어요")}
            className="flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-semibold text-stone-600 ring-1 ring-brand-100 disabled:opacity-40"
          >
            <Lock className="size-3.5" /> 나만 보기로
          </button>
        </div>
      )}
      <ErrorLine>{error}</ErrorLine>
      <div className="flex items-center justify-between gap-2">
        <ConfirmDelete
          disabled={pending}
          title="이 노트를 삭제할까요?"
          desc={shared ? `${partnerName}의 화면에서도 사라지고, 되돌릴 수 없어요.` : "지운 노트는 되돌릴 수 없어요."}
          onConfirm={() => run(() => deleteSelfNote(note.id), "삭제했어요")}
        />
        <Button size="sm" disabled={pending || !changed || !content.trim()} onClick={() => run(() => updateSelfNote(note.id, note.updated_at, content), "저장했어요")}>
          {pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}
