"use client";

import { Fragment, useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Lightbulb, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { flushSync } from "react-dom";
import { addNotes, reorderNotes, seeSelfNotes } from "@/app/actions";
import { NoteEditor } from "@/components/note-editor";
import { KindChips, LabelPicker } from "@/components/note-fields";
import { NoteKinds } from "@/components/note-kinds";
import { NoteList } from "@/components/note-list";
import { NoteReceived } from "@/components/note-received";
import { NoteSheet } from "@/components/note-sheet";
import { NoteLegend } from "@/components/note-legend";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { josa } from "@/lib/josa";
import { useBottomBar } from "@/lib/bottom-bar";
import { NOTE_BATCH_MAX, NOTE_MAX, isNoteKind, isSharedKind, placeholderFor, defaultForm, splitNote, type KindItem, type NoteForm, type NoteKind, type PartnerNote, type SelfNote } from "@/lib/notes";

type Props = {
  notes: PartnerNote[];
  /** 상대가 나에게 알려준 것. 연결한 상대가 없으면 null */
  received: SelfNote[] | null;
  kinds: KindItem[];
  /** 분류를 마지막으로 바꾼 때 (바꾼 적이 없으면 null) */
  kindsBase: string | null;
  userId: string;
  partnerName: string;
  prompt: { kind: NoteKind; q: string } | null;
};

export const PREVIEW = 6;
export const PREVIEW_PILLS = 20;

/** ids에 있는 노트끼리만 자리를 바꿔요 */
export function applyOrder<T extends { id: string }>(notes: T[], ids: string[]): T[] {
  const byId = new Map(notes.map((n) => [n.id, n]));
  const queue = ids.flatMap((id) => byId.get(id) ?? []);
  const moving = new Set(ids);
  return notes.map((n) => (moving.has(n.id) ? queue.shift()! : n));
}

/** 보낸 글이 이미 노트에 다 담겨 있는지 */
const allSaved = (notes: PartnerNote[], kind: NoteKind, form: NoteForm, content: string) => {
  const pieces = splitNote(form, content);
  return pieces.length > 0 && pieces.every((p) => notes.some((n) => n.kind === kind && n.content === p));
};

export function NoteBook({ notes, received, kinds, kindsBase, userId, partnerName, prompt }: Props) {
  const [kind, setKind] = useState<NoteKind>(() => kinds.find((k) => !k.hidden)?.key ?? "like");
  const [label, setLabel] = useState("");
  const [content, setContent] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [arranging, setArranging] = useState(false);
  // 잠깐 떴다 사라지는 안내
  const [toast, setToast] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<NoteKind>>(new Set());
  const [editing, setEditing] = useState<PartnerNote | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useBottomBar(true);

  const formOf = (k: NoteKind) => kinds.find((x) => x.key === k)?.form ?? defaultForm(k);
  const form = formOf(kind);

  // 쓰다 만 글은 이 기기에만 보관해요 (로그아웃하면 지워져요)
  const draftKey = `note-draft:${userId}`;
  const ready = useRef(false);
  // 담기를 누른 뒤 결과를 못 본 글. 노트에 담긴 게 보이면 입력칸에서 지워요 (두 번 담지 않게).
  const unsure = useRef<{ kind: NoteKind; form: NoteForm; content: string } | null>(null);
  // 새로 온 것은 이번에 본 걸로 남겨요. 속마음은 "알겠어"를 눌러야 해서 빼요.
  const fresh = (received ?? []).flatMap((n) => (n.kind !== "heart" && !n.seen_at ? n.id : [])).join();
  useEffect(() => {
    if (fresh) seeSelfNotes(fresh.split(",")).catch(() => {});
  }, [fresh]);
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d && isNoteKind(d.kind) && kinds.some((k) => k.key === d.kind) && typeof d.content === "string") {
        if (d.sending) {
          if (allSaved(notes, d.kind, formOf(d.kind), d.content)) {
            localStorage.removeItem(draftKey);
            return;
          }
          unsure.current = { kind: d.kind, form: formOf(d.kind), content: d.content };
        }
        /* eslint-disable react-hooks/set-state-in-effect -- 한 번만 복원 */
        setKind(d.kind);
        setLabel(typeof d.label === "string" ? d.label : "");
        setContent(d.content);
        /* eslint-enable react-hooks/set-state-in-effect */
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 열 때 한 번만
  }, [draftKey]);
  useEffect(() => {
    // 첫 화면의 빈 칸이 보관해 둔 글을 지우지 않게 한 번 건너뛰어요
    if (!ready.current) {
      ready.current = true;
      return;
    }
    try {
      if (content.trim()) localStorage.setItem(draftKey, JSON.stringify({ kind, label, content }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [draftKey, kind, label, content]);
  useEffect(() => {
    const u = unsure.current;
    if (!u || !allSaved(notes, u.kind, u.form, u.content)) return;
    unsure.current = null;
    setContent((c) => (c === u.content ? "" : c));
  }, [notes]);

  const pieces = splitNote(form, content).length;
  const tooMany = pieces > NOTE_BATCH_MAX;

  /** 적는 창을 열어요. 쓰던 글이 있으면 분류만 바꾸고 글은 그대로 둬요. */
  const write = (k: NoteKind, q: string | null = null) => {
    // 창을 띄운 뒤 같은 누름 안에서 바로 focus해야 휴대폰 키보드가 올라와요
    flushSync(() => {
      setKind(k);
      setHint(q);
      setError(null);
      setToast(null);
      setWriting(true);
    });
    box.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);
  const closeEditor = useCallback((done?: string) => {
    setEditing(null);
    if (done) setToast(done);
  }, []);

  const add = () => {
    if (pending || pieces === 0 || tooMany) return;
    // 결과를 보기 전에 화면을 나가도 다시 열 때 담겼는지 확인할 수 있게 표시해 둬요
    const keep = (sending: boolean) => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ kind, label, content, sending }));
      } catch {}
    };
    setError(null);
    keep(true);
    start(async () => {
      try {
        const res = await addNotes({ kind, label: form === "label" ? label : "", content, pill: form === "pill" });
        if (!res.ok) throw new Error();
        try {
          localStorage.removeItem(draftKey);
        } catch {}
        setContent("");
        setLabel("");
        setHint(null);
        setWriting(false);
        setToast(pieces > 1 ? `${pieces}개를 담았어요` : "담았어요");
      } catch {
        keep(false);
        setError("담지 못했어요. 적은 건 그대로 있으니 잠시 뒤 다시 눌러 주세요.");
      }
    });
  };

  const q = query.trim().toLowerCase();
  // 옮긴 순서는 저장이 끝나기 전에도 바로 보여 줘요. 저장에 실패하면 원래 순서로 돌아가요.
  const [ordered, setOrdered] = useOptimistic(notes, applyOrder<PartnerNote>);
  const [, startMove] = useTransition();
  const [moveFailed, setMoveFailed] = useState<NoteKind | null>(null);
  const move = (k: NoteKind, moved: string[], list: PartnerNote[]) => {
    // 접혀 있어 안 보이던 노트는 원래 순서대로 뒤에 붙여요
    const ids = [...moved, ...list.map((n) => n.id).filter((id) => !moved.includes(id))];
    setMoveFailed(null);
    startMove(async () => {
      setOrdered(ids);
      const res = await reorderNotes(ids).catch(() => ({ ok: false }));
      if (!res.ok) setMoveFailed(k);
    });
  };

  const told = (received ?? []).filter((n) => !q || `${n.label ?? ""} ${n.content}`.toLowerCase().includes(q));
  const shown = q ? ordered.filter((n) => `${n.label ?? ""} ${n.content}`.toLowerCase().includes(q)) : ordered;

  const current = kinds.find((k) => k.key === kind) ?? kinds[0];
  // 같이 채우는 분류가 늘 위. 숨긴 분류라도 상대가 알려준 게 있으면 보여 줘요.
  const visible = kinds.filter((k) => !k.hidden || received?.some((n) => n.kind === k.key));
  const inOrder = [...visible.filter((k) => isSharedKind(k.key)), ...visible.filter((k) => !isSharedKind(k.key))];
  const firstOwn = inOrder.find((k) => !isSharedKind(k.key))?.key;
  const hidden = kinds.filter((k) => !visible.includes(k));
  const counts = new Map<NoteKind, number>();
  for (const n of notes) counts.set(n.kind, (counts.get(n.kind) ?? 0) + 1);
  const hiddenNotes = hidden.reduce((sum, k) => sum + (counts.get(k.key) ?? 0), 0);
  const drafting = content.trim().length > 0;

  return (
    <>
      {received && <NoteLegend open={`${josa(partnerName, "이/가")} 알려줬어요`} lock="내가 적었어요 (나만 봐요)" />}
      {prompt && (
        <button
          type="button"
          onClick={() => write(prompt.kind, prompt.q)}
          className="flex items-center gap-3 rounded-3xl bg-amber-50/80 px-4 py-3 text-left ring-1 ring-amber-100 transition active:scale-[0.99]"
        >
          <Lightbulb className="size-5 shrink-0 text-amber-600" />
          <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-stone-700">{prompt.q}</span>
          <span className="shrink-0 text-xs font-bold text-amber-600">적기</span>
        </button>
      )}

      <div className="flex items-center gap-2">
        {notes.length > 0 && (
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="노트에서 찾기"
              aria-label="노트에서 찾기"
              className={cx(inputClass, "!rounded-full !bg-white/90 !px-11")}
            />
            {query && (
              <button type="button" aria-label="검색 지우기" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-stone-400">
                <X className="size-4" />
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => setArranging(true)}
          className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/90 px-4 py-3 text-sm font-semibold text-stone-500 ring-1 ring-brand-100 active:scale-[0.97]"
        >
          <SlidersHorizontal className="size-4" /> 분류
        </button>
      </div>
      {!q && notes.length > 0 && <p className="-mt-2 px-2 text-xs text-stone-400">누르면 수정하거나 맨 위에 고정하고, 꾹 눌러 끌면 순서를 바꿔요</p>}
      {q && shown.length + told.length === 0 && <p className="py-6 text-center text-sm text-stone-400">찾는 내용이 없어요</p>}

      {(q ? kinds : inOrder).map(({ key: k, label: name, emoji, form: shape }) => {
        const all = shown.filter((n) => n.kind === k);
        const theirs = told.filter((n) => n.kind === k);
        if (q && all.length + theirs.length === 0) return null;
        const both = !!received && isSharedKind(k);
        // 체크한 건 아래로
        const list = shape === "check" ? [...all.filter((n) => !n.done_at), ...all.filter((n) => n.done_at)] : all;
        const limit = shape === "pill" ? PREVIEW_PILLS : PREVIEW;
        const open = !!q || expanded.has(k);
        const visible = open ? list : list.slice(0, limit);
        return (
          <Fragment key={k}>
            {!q && received && k === firstOwn && (
              <div className="flex items-center justify-between gap-3 px-1 pt-1">
                <h2 className="min-w-0 truncate text-[15px] font-bold text-stone-800">내가 {partnerName}에 대해 적는 것</h2>
                <span className="shrink-0 text-xs font-semibold text-stone-400">🔒 나만 봐요</span>
              </div>
            )}
            <Card className={cx(list.length + theirs.length === 0 && "!py-3.5")}>
              <div className="flex items-center gap-2">
                <span className="text-lg">{emoji}</span>
                <h2 className="text-[15px] font-bold text-stone-800">{name}</h2>
                {list.length + theirs.length > 0 && <span className="text-xs font-semibold text-stone-400">{list.length + theirs.length}</span>}
                <button
                  type="button"
                  aria-label={`${name} 적기`}
                  onClick={() => write(k)}
                  className="ml-auto flex size-9 items-center justify-center rounded-full bg-brand-50 text-brand-500 active:scale-90"
                >
                  <Plus className="size-4" strokeWidth={2.5} />
                </button>
              </div>
              {list.length + theirs.length > 0 && (
                <NoteList
                  kind={k}
                  form={shape}
                  notes={visible}
                  sortable={!q}
                  onOpen={setEditing}
                  onLift={() => setExpanded((e) => new Set(e).add(k))}
                  onMove={(moved) => move(k, moved, list)}
                  mark={() => (both && shape !== "check" ? "lock" : null)}
                  lead={(open ? theirs : theirs.slice(0, limit)).map((n) => (
                    <NoteReceived key={n.id} note={n} form={shape} />
                  ))}
                />
              )}
              {moveFailed === k && (
                <p role="alert" className="mt-2 text-xs font-semibold text-danger-600">
                  순서를 저장하지 못했어요. 다시 옮겨 주세요.
                </p>
              )}
              {!open && (list.length > limit || theirs.length > limit) && (
                <button type="button" onClick={() => setExpanded((s) => new Set(s).add(k))} className="mt-2 w-full py-2 text-center text-sm font-semibold text-stone-400">
                  {Math.max(0, list.length - limit) + Math.max(0, theirs.length - limit)}개 더 보기
                </button>
              )}
            </Card>
          </Fragment>
        );
      })}

      {!q && hidden.length > 0 && (
        <button type="button" onClick={() => setArranging(true)} className="py-1 text-center text-xs font-semibold text-stone-400">
          숨긴 분류 {hidden.length}개{hiddenNotes > 0 && ` · 노트 ${hiddenNotes}개`}
        </button>
      )}

      {/* 하단 메뉴 바로 위, 본문 폭의 오른쪽 끝 */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-20 mx-auto flex max-w-md flex-col items-end gap-2 px-5 md:max-w-2xl md:px-8">
        <p role="status" className={cx("self-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-onink shadow-soft transition-opacity", !toast && "opacity-0")}>
          {toast}
        </p>
        <button
          type="button"
          aria-label={drafting ? "쓰던 노트 이어 쓰기" : "새 노트 적기"}
          onClick={() => write(kind, hint)}
          className="pointer-events-auto flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-full bg-brand-500 px-4 font-semibold text-onbrand shadow-[0_8px_20px_-6px_rgb(236_90_126/0.7)] active:scale-95"
        >
          <Plus className="size-6" strokeWidth={2.5} />
          {drafting && <span className="pr-1 text-sm">이어 쓰기</span>}
        </button>
      </div>

      {writing && (
        <NoteSheet title="노트 적기" onClose={() => !pending && setWriting(false)}>
          {hint && <p className="text-[15px] font-semibold leading-snug text-amber-600">{hint}</p>}
          <KindChips
            kinds={kinds}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setHint(null);
              box.current?.focus({ preventScroll: true });
            }}
          />
          {form === "label" && <LabelPicker value={label} onChange={setLabel} />}
          <textarea
            ref={box}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setError(null);
            }}
            rows={kind === "letter" ? 6 : 3}
            maxLength={NOTE_MAX}
            aria-label={`${current.label} 적기`}
            placeholder={placeholderFor(current)}
            className={cx(inputClass, "field-sizing-content max-h-[40dvh] shrink-0 resize-none leading-6")}
          />
          <div className="flex items-center justify-between gap-3">
            <p role={error ? "alert" : undefined} className={cx("min-w-0 text-xs", error ? "font-semibold text-danger-600" : "text-stone-400")}>
              {tooMany ? `한 번에 ${NOTE_BATCH_MAX}개까지 담을 수 있어요` : (error ?? "나만 볼 수 있고 알림도 가지 않아요")}
            </p>
            <Button size="sm" disabled={pending || pieces === 0 || tooMany} onClick={add}>
              <Plus className="size-4" /> {pending ? "담는 중…" : pieces > 1 ? `${pieces}개 담기` : "담기"}
            </Button>
          </div>
        </NoteSheet>
      )}
      {arranging && <NoteKinds kinds={kinds} base={kindsBase} counts={counts} onClose={() => setArranging(false)} />}
      {editing && <NoteEditor key={editing.id} note={editing} kinds={kinds} userId={userId} partnerName={partnerName} onClose={closeEditor} />}
    </>
  );
}
