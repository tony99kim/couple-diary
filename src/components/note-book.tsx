"use client";

import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { ChevronRight, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { flushSync } from "react-dom";
import { addDotLines, addNotes, reorderNotes } from "@/app/actions";
import { NoteEditor } from "@/components/note-editor";
import { KindChips, LabelPicker, ShowSwitch } from "@/components/note-fields";
import { NoteKinds } from "@/components/note-kinds";
import { NoteList, NotePills } from "@/components/note-list";
import { ScrollRow } from "@/components/scroll-row";
import { NotePick } from "@/components/note-pick";
import { NoteSides } from "@/components/note-sides";
import { NoteSheet } from "@/components/note-sheet";
import { Button, Card, Empty, PageHeader, cx, inputClass } from "@/components/ui";
import { dotText } from "@/lib/dot";
import { josa } from "@/lib/josa";
import { useBackClose } from "@/lib/use-back-close";
import { useBottomBar } from "@/lib/bottom-bar";
import { NOTE_BATCH_MAX, NOTE_MAX, isNoteKind, isSayingKind, placeholderFor, defaultForm, splitNote, type KindItem, type NoteForm, type NoteKind, type PartnerNote } from "@/lib/notes";

type Props = {
  notes: PartnerNote[];
  kinds: KindItem[];
  /** 분류를 마지막으로 바꾼 때 (바꾼 적이 없으면 null) */
  kindsBase: string | null;
  userId: string;
  partnerName: string;
  /** 연결한 상대가 있는지 (있어야 보여줄 수 있어요) */
  linked: boolean;
  /** 상대가 나에게 보여준 노트 가운데 아직 답하지 않은 수 */
  waiting: number;
  /** 캐릭터가 이미 말하는 유행어. 캐릭터가 없으면 null */
  spoken: string[] | null;
};

/** "전체"에서 한 분류를 몇 개까지 보일지. 나머지는 그 분류를 눌러서 봐요 */
const PREVIEW_PILLS = 8;
const PREVIEW_ROWS = 3;

/** ids에 있는 노트끼리만 자리를 바꿔요 */
function applyOrder(notes: PartnerNote[], ids: string[]) {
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

export function NoteBook({ notes, kinds, kindsBase, userId, partnerName, linked, waiting, spoken }: Props) {
  const [kind, setKind] = useState<NoteKind>(() => kinds.find((k) => !k.hidden)?.key ?? "like");
  const [label, setLabel] = useState("");
  const [content, setContent] = useState("");
  const [wantShow, setWantShow] = useState(false);
  const [wantSay, setWantSay] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [arranging, setArranging] = useState(false);
  // 잠깐 떴다 사라지는 안내
  const [toast, setToast] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // null이면 찾기 칸을 닫아 둔 거예요
  const [query, setQuery] = useState<string | null>(null);
  // 고른 분류. null이면 전체
  const [tab, setTab] = useState<NoteKind | null>(null);
  // 여러 개를 골라 한꺼번에 보여주는 중인지
  const [wantPick, setPicking] = useState(false);
  const picking = linked && wantPick;
  // 꾹 눌러서 켰으면 그 노트를 골라 둔 채로 시작해요
  const [firstPick, setFirstPick] = useState<string | null>(null);
  useBackClose(picking, () => setPicking(false));
  const pickFrom = (n: PartnerNote) => {
    setQuery(null);
    if (tab !== n.kind) setTab(null);
    setFirstPick(n.id);
    setPicking(true);
    setToast(null);
  };
  // 숨긴 분류는 고르는 화면에 안 나와서 찾기 결과에서도 켜지 않아요
  const canPick = (k: KindItem) => (linked && !k.hidden ? pickFrom : undefined);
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

  const split = splitNote(form, content);
  const pieces = split.length;
  // 캐릭터 유행어로 같이 보낼 수 있는 글 (짧은 글만)
  const sayable = split.filter((p) => dotText(p));
  const canSay = !!spoken && isSayingKind(kinds.find((k) => k.key === kind)) && (!pieces || sayable.length > 0);
  const saying = canSay && wantSay;
  const tooMany = pieces > NOTE_BATCH_MAX;

  /** 적는 창을 열어요. 쓰던 글이 있으면 분류만 바꾸고 글은 그대로 둬요. */
  const write = (k: NoteKind) => {
    // 창을 띄운 뒤 같은 누름 안에서 바로 focus해야 휴대폰 키보드가 올라와요
    flushSync(() => {
      setKind(k);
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
        const res = await addNotes({ kind, label: form === "label" ? label : "", content, pill: form === "pill", show });
        if (!res.ok) throw new Error();
        try {
          localStorage.removeItem(draftKey);
        } catch {}
        // 노트는 이미 담겼으니, 캐릭터에게 못 보내도 글을 되돌리지 않아요
        const sent = saying && sayable.length > 0 ? await addDotLines(sayable, "both").catch(() => ({ failed: true })) : null;
        setContent("");
        setLabel("");
        setWantShow(false);
        setWantSay(false);
        setWriting(false);
        // 다른 분류를 보던 중이면 방금 담은 게 보이게 옮겨 가요
        setTab((t) => t && kind);
        if (sent) setToast("failed" in sent ? "담았지만 캐릭터에게는 못 보냈어요" : "full" in sent && sent.full ? "담았어요. 캐릭터 유행어는 자리가 없어요" : "담고 캐릭터에게도 보냈어요");
        else setToast(show ? `${partnerName}에게 보여줬어요` : pieces > 1 ? `${pieces}개를 담았어요` : "담았어요");
      } catch {
        keep(false);
        setError("담지 못했어요. 적은 건 그대로 있으니 잠시 뒤 다시 눌러 주세요.");
      }
    });
  };

  const q = (query ?? "").trim().toLowerCase();
  // 옮긴 순서는 저장이 끝나기 전에도 바로 보여 줘요. 저장에 실패하면 원래 순서로 돌아가요.
  const [ordered, setOrdered] = useOptimistic(notes, applyOrder);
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

  const shown = q ? ordered.filter((n) => `${n.label ?? ""} ${n.content}`.toLowerCase().includes(q)) : ordered;

  const current = kinds.find((k) => k.key === kind) ?? kinds[0];
  const show = linked && wantShow;
  const tabs = kinds.filter((k) => !k.hidden);
  const active = tabs.find((k) => k.key === tab) ?? null;
  const hidden = kinds.filter((k) => k.hidden);
  const counts = new Map<NoteKind, number>();
  for (const n of notes) counts.set(n.kind, (counts.get(n.kind) ?? 0) + 1);
  const hiddenNotes = hidden.reduce((sum, k) => sum + (counts.get(k.key) ?? 0), 0);
  const drafting = content.trim().length > 0;

  const groups = (q ? kinds : active ? [active] : tabs).flatMap((k) => {
    const all = shown.filter((n) => n.kind === k.key);
    // 체크한 건 아래로
    const list = k.form === "check" ? [...all.filter((n) => !n.done_at), ...all.filter((n) => n.done_at)] : all;
    return list.length > 0 ? [{ ...k, list }] : [];
  });
  const tabClass = (on: boolean) => cx("shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition", on ? "bg-ink text-onink" : "bg-white/90 text-stone-500 ring-1 ring-brand-100");
  const iconClass = "flex size-10 items-center justify-center rounded-full text-stone-500 active:bg-brand-50";

  return (
    <>
      <PageHeader
        subtitle={linked ? undefined : "🔒 나만 보는"}
        title={linked ? "노트" : `${partnerName} 노트`}
        action={
          <div className="-mr-2 flex shrink-0">
            {notes.length > 0 && !picking && (
              <button type="button" aria-label="노트에서 찾기" aria-expanded={query !== null} onClick={() => setQuery(query === null ? "" : null)} className={iconClass}>
                <Search className="size-5" />
              </button>
            )}
            {!picking && (
              <button type="button" aria-label="분류 바꾸기" onClick={() => setArranging(true)} className={iconClass}>
                <SlidersHorizontal className="size-5" />
              </button>
            )}
          </div>
        }
      />

      {linked && (
        <div className="flex flex-col gap-2">
          <NoteSides side="mine" partnerName={partnerName} waiting={waiting} />
          <p className="flex flex-wrap items-center justify-center gap-x-2 text-xs text-stone-400">
            <span>{picking ? "💌 보여준 글 · 🔒 나만 보는 글" : `보여주기를 켠 글만 ${josa(partnerName, "이/가")} 볼 수 있어요`}</span>
            {notes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery(null);
                  setFirstPick(null);
                  setPicking(!picking);
                  setToast(null);
                }}
                className="-my-2 py-2 font-semibold text-brand-600"
              >
                {picking ? "그만 고르기" : "여러 개 고르기"}
              </button>
            )}
          </p>
        </div>
      )}

      {query !== null ? (
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="노트에서 찾기" aria-label="찾을 말" className={cx(inputClass, "!rounded-full !bg-white/90 !px-11")} />
          <button type="button" aria-label="찾기 닫기" onClick={() => setQuery(null)} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-stone-400">
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <ScrollRow className="-mx-5 md:-mx-8" rowClassName="flex gap-1.5 px-5 py-0.5 md:px-8" follow={active?.key ?? ""}>
          <button type="button" aria-current={!active || undefined} onClick={() => setTab(null)} className={tabClass(!active)}>
            전체
          </button>
          {tabs.map((k) => (
            <button key={k.key} type="button" aria-current={active?.key === k.key || undefined} onClick={() => setTab(k.key)} className={tabClass(active?.key === k.key)}>
              {k.emoji} {k.label}
            </button>
          ))}
        </ScrollRow>
      )}

      {picking ? (
        <NotePick
          groups={groups}
          notes={notes}
          kinds={kinds}
          partnerName={partnerName}
          spoken={spoken}
          first={firstPick}
          onStop={() => setPicking(false)}
          onDone={(message) => {
            setPicking(false);
            setToast(message);
          }}
        />
      ) : groups.length > 0 ? (
        <Card className="!py-1.5">
          <div className="flex flex-col divide-y divide-brand-100/60">
            {groups.map((group) => {
              const { key: k, label: name, emoji, form: shape, list } = group;
              // 전체에서는 분류별로 묶어 앞의 몇 개만. 하나만 넘칠 때는 "더 보기" 대신 그냥 보여 줘요
              const grouped = !active && !q;
              const pills = grouped && shape === "pill";
              const max = pills ? PREVIEW_PILLS : PREVIEW_ROWS;
              const seen = grouped && list.length > max + 1 ? list.slice(0, max) : list;
              const more = list.length - seen.length;
              return (
                <section key={k} aria-label={name} className={cx(grouped && "py-4", grouped && !pills && "pb-1.5")}>
                  {grouped && (
                    <button type="button" onClick={() => setTab(k)} className={cx("flex w-full items-center gap-1.5 text-left text-sm font-bold text-stone-700", pills ? "pb-2.5" : "pb-1")}>
                      <span aria-hidden>{emoji}</span>
                      <span className="min-w-0 truncate">{name}</span>
                      <span className="font-semibold text-stone-400">{list.length}</span>
                      <ChevronRight className="ml-auto size-4 shrink-0 text-stone-300" />
                    </button>
                  )}
                  {pills ? (
                    <NotePills kind={k} form={shape} notes={seen} onMove={(moved) => move(k, moved, list)} more={more} onOpen={setEditing} onPick={canPick(group)} onMore={() => setTab(k)} partnerName={partnerName} />
                  ) : (
                    <NoteList
                      kind={k}
                      form={shape}
                      emoji={q ? emoji : undefined}
                      short={grouped}
                      notes={seen}
                      sortable={!q}
                      onOpen={setEditing}
                      onPick={canPick(group)}
                      onMove={(moved) => move(k, moved, list)}
                      partnerName={partnerName}
                    />
                  )}
                  {moveFailed === k && (
                    <p role="alert" className="pb-3 text-xs font-semibold text-danger-600">
                      순서를 저장하지 못했어요. 다시 옮겨 주세요.
                    </p>
                  )}
                  {more > 0 && !pills && (
                    <button type="button" onClick={() => setTab(k)} className="py-2 text-sm font-semibold text-stone-400">
                      {more}개 더 보기
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </Card>
      ) : q ? (
        <p className="py-6 text-center text-sm text-stone-400">찾는 내용이 없어요</p>
      ) : (
        <Empty emoji={active?.emoji ?? "📝"} title="아직 적은 게 없어요" desc="오른쪽 아래 +를 눌러 짧게 적어 보세요." />
      )}

      {!q && !active && !picking && hidden.length > 0 && (
        <button type="button" onClick={() => setArranging(true)} className="py-1 text-center text-xs font-semibold text-stone-400">
          숨긴 분류 {hidden.length}개{hiddenNotes > 0 && ` · 노트 ${hiddenNotes}개`}
        </button>
      )}

      {/* 하단 메뉴 바로 위, 본문 폭의 오른쪽 끝 */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-20 mx-auto flex max-w-md flex-col items-end gap-2 px-5 md:max-w-2xl md:px-8">
        <p role="status" className={cx("self-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-onink shadow-soft transition-opacity", !toast && "opacity-0")}>
          {toast}
        </p>
        {!picking && (
          <button
            type="button"
            aria-label={drafting ? "쓰던 노트 이어 쓰기" : "새 노트 적기"}
            onClick={() => write(drafting ? kind : (active?.key ?? kind))}
            className="pointer-events-auto flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-full bg-brand-500 px-4 font-semibold text-onbrand shadow-[0_8px_20px_-6px_rgb(236_90_126/0.7)] active:scale-95"
          >
            <Plus className="size-6" strokeWidth={2.5} />
            {drafting && <span className="pr-1 text-sm">이어 쓰기</span>}
          </button>
        )}
      </div>

      {writing && (
        <NoteSheet title="노트 적기" onClose={() => !pending && setWriting(false)}>
          <KindChips
            kinds={kinds}
            value={kind}
            onChange={(k) => {
              setKind(k);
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
          {linked && <ShowSwitch on={show} partnerName={partnerName} onChange={setWantShow} />}
          {canSay && <ShowSwitch on={saying} partnerName={partnerName} label="캐릭터 유행어로 보내기" onChange={setWantSay} />}
          <div className="flex items-center justify-between gap-3">
            <p role={error ? "alert" : undefined} className={cx("min-w-0 text-xs", error ? "font-semibold text-danger-600" : "text-stone-400")}>
              {tooMany ? `한 번에 ${NOTE_BATCH_MAX}개까지 담을 수 있어요` : (error ?? (saying ? (sayable.length < pieces ? `20자가 넘거나 링크가 있는 ${pieces - sayable.length}개는 빼고 보내요` : "홈에서 캐릭터가 말해서 둘 다 보여요") : show ? "알림에는 내용이 나오지 않아요" : "나만 볼 수 있고 알림도 가지 않아요"))}
            </p>
            <Button size="sm" disabled={pending || pieces === 0 || tooMany} onClick={add}>
              <Plus className="size-4" /> {pending ? "담는 중…" : pieces > 1 ? `${pieces}개 담기` : "담기"}
            </Button>
          </div>
        </NoteSheet>
      )}
      {arranging && <NoteKinds kinds={kinds} base={kindsBase} counts={counts} canSay={!!spoken} onClose={() => setArranging(false)} />}
      {editing && <NoteEditor spoken={spoken} linked={linked} key={editing.id} note={editing} kinds={kinds} userId={userId} partnerName={partnerName} onClose={closeEditor} />}
    </>
  );
}
