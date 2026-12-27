"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Lock, PencilLine, Pin, Plus, RefreshCw, Send } from "lucide-react";
import { flushSync } from "react-dom";
import { addSelfNote, deleteSelfNote, pinSelfNote, shareSelfNote, unshareSelfNote, updateSelfNote, type NoteResult } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { NoteSheet } from "@/components/note-sheet";
import { NoteTitle } from "@/components/note-tabs";
import { ScrollRow } from "@/components/scroll-row";
import { SelfFields } from "@/components/self-fields";
import { SelfLinks, SelfPaper } from "@/components/self-paper";
import { Button, Card, cx } from "@/components/ui";
import { useBottomBar } from "@/lib/bottom-bar";
import { josa } from "@/lib/josa";
import { PAPERS, SELF_STARTERS, isPaper, type SelfNote, type SelfPage } from "@/lib/notes";

type Props = { notes: SelfNote[]; userId: string; partnerId: string | null; partnerName: string; myName: string };

const BLANK: SelfPage = { title: null, emoji: null, color: null, topic: null, content: "" };
const STARTERS_SHOWN = 4;

/** 빈칸과 앞뒤 빈 자리는 없는 것으로 봐요 */
const tidy = (p: SelfPage): SelfPage => ({ title: p.title?.trim() || null, emoji: p.emoji, color: p.color, topic: p.topic?.trim() || null, content: p.content.trim() });
const pageOf = ({ title, emoji, color, topic, content }: SelfPage): SelfPage => ({ title, emoji, color, topic, content });
const samePage = (a: SelfPage, b: SelfPage) => JSON.stringify(tidy(a)) === JSON.stringify(tidy(b));
const hasText = (p: SelfPage) => !!(p.content.trim() || p.title?.trim());

/** 이 기기에 보관한 글. 예전에 글만 보관한 것도 읽어요. */
function readPage(d: unknown): SelfPage | null {
  if (!d || typeof d !== "object") return null;
  const { title, emoji, color, topic, content } = d as Record<string, unknown>;
  if (typeof content !== "string") return null;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  return { title: str(title), emoji: str(emoji), color: isPaper(color) ? color : null, topic: str(topic), content };
}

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
export function NoteSelf({ notes, userId, partnerId, partnerName, myName }: Props) {
  // 쓰다 만 글은 이 기기에만 보관해요 (로그아웃하면 지워져요). id는 담긴 노트의 번호가 돼서 두 번 담기지 않아요.
  const draftKey = `note-draft:${userId}:me`;
  const [draft, setDraft] = useState<{ id: string; page: SelfPage }>(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      const page = readPage(d);
      if (page && typeof d.id === "string" && !notes.some((n) => n.id === d.id && samePage(n, page))) return { id: d.id, page };
    } catch {}
    return { id: crypto.randomUUID(), page: BLANK };
  });
  const [topic, setTopic] = useState<string | null>(null);
  const [from, setFrom] = useState(0);
  const [writing, setWriting] = useState(false);
  const [editing, setEditing] = useState<SelfNote | null>(null);
  const [telling, setTelling] = useState<SelfNote | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useBottomBar(true);

  useEffect(() => {
    try {
      if (hasText(draft.page)) localStorage.setItem(draftKey, JSON.stringify({ id: draft.id, ...draft.page }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [draftKey, draft]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const add = useRun((done) => {
    setDraft({ id: crypto.randomUUID(), page: BLANK });
    setTopic(null);
    setWriting(false);
    setToast(done);
  });
  const type = (patch: Partial<SelfPage>) => {
    setDraft((d) => ({ ...d, page: { ...d.page, ...patch } }));
    add.setError(null);
  };
  const focusEnd = () => {
    const el = box.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  };
  const topics = [...new Set(notes.flatMap((n) => n.topic ?? []))];
  // 마지막 글을 지우거나 옮겨 없어진 묶음이면 전체를 보여 줘요
  const active = topic && topics.includes(topic) ? topic : null;
  const shown = active ? notes.filter((n) => n.topic === active) : notes;
  const starters = Array.from({ length: STARTERS_SHOWN }, (_, i) => SELF_STARTERS[(from + i) % SELF_STARTERS.length]);
  const write = (starter?: string) => {
    // 창을 띄운 뒤 같은 누름 안에서 바로 focus해야 휴대폰 키보드가 올라와요
    flushSync(() => {
      // 쓰던 글이 있으면 지우지 않고 아래에 이어 붙여요
      if (starter) type({ content: `${draft.page.content.trim() ? `${draft.page.content.trimEnd()}\n` : ""}${starter} ` });
      // 보고 있던 묶음에 바로 담기게
      else if (!hasText(draft.page) && active) type({ topic: active });
      setToast(null);
      setWriting(true);
    });
    focusEnd();
  };
  const drafting = hasText(draft.page);
  const isShared = (n: SelfNote) => !!partnerId && n.shared_with === partnerId;

  return (
    <>
      <Card className="!p-4">
        <button type="button" onClick={() => write()} className="flex w-full items-center gap-3 rounded-2xl bg-brand-50/60 px-4 py-3.5 text-left ring-1 ring-brand-100 active:scale-[0.99]">
          <PencilLine className="size-5 shrink-0 text-brand-500" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-stone-800">{drafting ? "쓰던 글 이어 쓰기" : "빈 종이에 적기"}</span>
            <span className="block break-keep text-xs leading-5 text-stone-500">{partnerId ? `${josa(partnerName, "이/가")} 알아줬으면 하는 나, 무엇이든 좋아요` : "나는 어떤 사람인가요? 무엇이든 좋아요"}</span>
          </span>
        </button>
        <div className="mt-3 flex items-center justify-between px-1">
          <p className="text-xs text-stone-400">막막하면 눌러서 시작해요</p>
          <button type="button" onClick={() => setFrom((f) => (f + STARTERS_SHOWN) % SELF_STARTERS.length)} className="-m-2 flex items-center gap-1 p-2 text-xs font-semibold text-stone-500">
            <RefreshCw className="size-3.5" /> 다른 말
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {starters.map((s) => (
            <button key={s} type="button" onClick={() => write(s)} className="rounded-full bg-brand-50 px-3 py-2 text-[13px] font-semibold text-brand-600 active:scale-[0.97]">
              {s.replace(/:$/, "")}…
            </button>
          ))}
        </div>
      </Card>

      <NoteTitle note={partnerId ? "알려준 것만 상대에게 보여요" : "🔒 나만 봐요"}>{`내가 적은 ${myName}`}</NoteTitle>
      {topics.length > 0 && (
        <ScrollRow className="-mx-5" rowClassName="px-5">
          <div className="flex w-max gap-2">
            {[null, ...topics].map((t) => (
              <button
                key={t ?? ""}
                type="button"
                aria-pressed={active === t}
                onClick={() => setTopic(t)}
                className={cx("whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition", active === t ? "bg-ink text-onink" : "bg-white/80 text-stone-500 ring-1 ring-brand-100")}
              >
                {t ?? "전체"}
              </button>
            ))}
          </div>
        </ScrollRow>
      )}
      {notes.length === 0 && <p className="py-4 text-center text-sm text-stone-400">아직 적은 게 없어요</p>}
      {shown.map((n) => (
        <section key={n.id} className={cx("rounded-[28px] p-4 shadow-soft ring-1 ring-brand-100/60", n.color ? PAPERS[n.color].bg : "bg-white/90")}>
          <button type="button" onClick={() => setEditing(n)} className="block w-full text-left">
            <SelfPaper page={n} clamp />
          </button>
          <SelfLinks content={n.content} />
          <div className="mt-3 flex min-h-9 items-center justify-between gap-2">
            {n.pinned && <Pin aria-label="고정" className="size-3.5 shrink-0 text-brand-500" />}
            {isShared(n) ? (
              <span className="mr-auto text-xs font-semibold text-brand-600">
                💌 {partnerName}에게 알려줬어요{n.seen_at && <span className="text-stone-500"> · {partnerName}: 알겠어 💗</span>}
              </span>
            ) : (
              <>
                <span className="mr-auto flex items-center gap-1 text-xs font-semibold text-stone-500">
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
        </section>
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
          <SelfFields page={draft.page} onChange={type} topics={topics} box={box} />
          <div className="flex items-center justify-between gap-3">
            <p role={add.error ? "alert" : undefined} className={cx("min-w-0 text-xs", add.error ? "font-semibold text-danger-600" : "text-stone-400")}>
              {add.error ?? (partnerId ? "🔒 먼저 나만 보기로 담겨요" : "🔒 나만 볼 수 있어요")}
            </p>
            <Button size="sm" disabled={add.pending || !drafting} onClick={() => add.run(() => addSelfNote(draft.id, tidy(draft.page)), "담았어요")}>
              <Plus className="size-4" /> {add.pending ? "담는 중…" : "담기"}
            </Button>
          </div>
        </NoteSheet>
      )}
      {telling && <Tell note={telling} partnerName={partnerName} onClose={(done) => (setTelling(null), done && setToast(done))} />}
      {editing && (
        <Edit key={editing.id} note={editing} shared={isShared(editing)} topics={topics} userId={userId} partnerName={partnerName} onClose={(done) => (setEditing(null), done && setToast(done))} />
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
      <div className={cx("max-h-[35dvh] shrink-0 overflow-y-auto rounded-2xl px-4 py-3 ring-1 ring-brand-100", note.color ? PAPERS[note.color].bg : "bg-brand-50/60")}>
        <SelfPaper page={note} />
      </div>
      <ul className="flex list-disc flex-col gap-1 break-keep pl-5 text-[13px] leading-5 text-stone-500">
        <li>{partnerName}의 노트에서 내 이름을 누르면 맨 위에 보여요</li>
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

function Edit({ note, shared, topics, userId, partnerName, onClose }: { note: SelfNote; shared: boolean; topics: string[]; userId: string; partnerName: string; onClose: (done?: string) => void }) {
  const draftKey = `note-draft:${userId}:me:${note.id}`;
  // 고치다 만 글이 이 기기에 있고, 그 사이 다른 기기에서 고치지 않았으면 이어서 써요
  const [page, setPage] = useState<SelfPage>(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d && d.base === note.updated_at) return { ...pageOf(note), ...readPage({ ...pageOf(note), ...d }) };
    } catch {}
    return pageOf(note);
  });
  const [armed, setArmed] = useState(false);
  const changed = !samePage(page, note);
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
      if (changed) localStorage.setItem(draftKey, JSON.stringify({ base: note.updated_at, ...page }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [changed, page, draftKey, note.updated_at]);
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
      {armed && <p className="text-xs font-semibold text-danger-600">수정한 내용이 저장되지 않았어요. 버리려면 X를 한 번 더 눌러 주세요.</p>}
      <SelfFields
        page={page}
        topics={topics}
        onChange={(patch) => {
          setPage((p) => ({ ...p, ...patch }));
          setError(null);
        }}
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
        <Button size="sm" disabled={pending || !changed || !hasText(page)} onClick={() => run(() => updateSelfNote(note.id, note.updated_at, tidy(page)), "저장했어요")}>
          {pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}
