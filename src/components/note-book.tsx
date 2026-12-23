"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ExternalLink, Lightbulb, Pin, Plus, Search, X } from "lucide-react";
import { addNotes, markNote } from "@/app/actions";
import { NoteEditor } from "@/components/note-editor";
import { KindChips, LabelPicker } from "@/components/note-fields";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { linkLabel } from "@/lib/link-label";
import { formatDate } from "@/lib/time";
import { NOTE_BATCH_MAX, NOTE_KINDS, NOTE_KIND_KEYS, NOTE_MAX, isNoteKind, pullLinks, splitNote, splitsByLine, type NoteKind, type PartnerNote } from "@/lib/notes";

type Props = {
  notes: PartnerNote[];
  userId: string;
  prompt: { kind: NoteKind; q: string };
};

const PREVIEW = 6;

/** 보낸 글이 이미 노트에 다 담겨 있는지 */
const allSaved = (notes: PartnerNote[], kind: NoteKind, content: string) => {
  const pieces = splitNote(kind, content);
  return pieces.length > 0 && pieces.every((p) => notes.some((n) => n.kind === kind && n.content === p));
};

export function NoteBook({ notes, userId, prompt }: Props) {
  const [kind, setKind] = useState<NoteKind>("like");
  const [label, setLabel] = useState("");
  const [content, setContent] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<NoteKind>>(new Set());
  const [editing, setEditing] = useState<PartnerNote | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const composer = useRef<HTMLDivElement>(null);

  // 쓰다 만 글은 이 기기에만 보관해요 (로그아웃하면 지워져요)
  const draftKey = `note-draft:${userId}`;
  const ready = useRef(false);
  // 담기를 누른 뒤 결과를 못 본 글. 노트에 담긴 게 보이면 입력칸에서 지워요 (두 번 담지 않게).
  const unsure = useRef<{ kind: NoteKind; content: string } | null>(null);
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d && isNoteKind(d.kind) && typeof d.content === "string") {
        if (d.sending) {
          if (allSaved(notes, d.kind, d.content)) {
            localStorage.removeItem(draftKey);
            return;
          }
          unsure.current = { kind: d.kind, content: d.content };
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
    if (!u || !allSaved(notes, u.kind, u.content)) return;
    unsure.current = null;
    setContent((c) => (c === u.content ? "" : c));
  }, [notes]);

  const pieces = splitNote(kind, content).length;
  const tooMany = pieces > NOTE_BATCH_MAX;

  /** 분류를 고르고 바로 적기 시작 */
  const write = (k: NoteKind, q: string | null = null) => {
    setKind(k);
    setHint(q);
    setMsg(null);
    box.current?.focus({ preventScroll: true });
    composer.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const add = () => {
    if (pending || pieces === 0 || tooMany) return;
    // 결과를 보기 전에 화면을 나가도 다시 열 때 담겼는지 확인할 수 있게 표시해 둬요
    const keep = (sending: boolean) => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ kind, label, content, sending }));
      } catch {}
    };
    keep(true);
    start(async () => {
      try {
        const res = await addNotes({ kind, label, content });
        if (!res.ok) throw new Error();
        try {
          localStorage.removeItem(draftKey);
        } catch {}
        setContent("");
        setLabel("");
        setHint(null);
        setMsg({ ok: true, text: pieces > 1 ? `${pieces}개를 담았어요` : "담았어요" });
      } catch {
        keep(false);
        setMsg({ ok: false, text: "담지 못했어요. 적은 건 그대로 있으니 잠시 뒤 다시 눌러 주세요." });
      }
    });
  };

  const q = query.trim().toLowerCase();
  const shown = q ? notes.filter((n) => `${n.label ?? ""} ${n.content}`.toLowerCase().includes(q)) : notes;

  return (
    <>
      <button
        type="button"
        onClick={() => write(prompt.kind, prompt.q)}
        className="flex items-center gap-3 rounded-3xl bg-amber-50/80 px-4 py-3.5 text-left ring-1 ring-amber-100 transition active:scale-[0.99]"
      >
        <Lightbulb className="size-5 shrink-0 text-amber-600" />
        <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-stone-700">{prompt.q}</span>
        <span className="shrink-0 text-xs font-bold text-amber-600">적기</span>
      </button>

      <div ref={composer}>
        <Card className="flex flex-col gap-3">
          <KindChips value={kind} onChange={(k) => write(k)} />
          {kind === "info" && <LabelPicker value={label} onChange={setLabel} />}
          <textarea
            ref={box}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setMsg(null);
            }}
            rows={kind === "letter" ? 6 : 2}
            maxLength={NOTE_MAX}
            aria-label={`${NOTE_KINDS[kind].label} 적기`}
            placeholder={hint ?? NOTE_KINDS[kind].placeholder}
            className={cx(inputClass, "field-sizing-content max-h-80 resize-none leading-6")}
          />
          <div className="flex items-center justify-between gap-3">
            <p role="status" className={cx("min-w-0 text-xs", msg && !msg.ok ? "font-semibold text-brand-600" : "text-stone-400")}>
              {tooMany ? `한 번에 ${NOTE_BATCH_MAX}개까지 담을 수 있어요` : (msg?.text ?? "나만 볼 수 있고 알림도 가지 않아요")}
            </p>
            <Button size="sm" disabled={pending || pieces === 0 || tooMany} onClick={add}>
              <Plus className="size-4" /> {pending ? "담는 중…" : splitsByLine(kind) && pieces > 1 ? `${pieces}개 담기` : "담기"}
            </Button>
          </div>
        </Card>
      </div>

      {notes.length > 0 && (
        <div className="relative">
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
      {q && shown.length === 0 && <p className="py-6 text-center text-sm text-stone-400">찾는 내용이 없어요</p>}

      {NOTE_KIND_KEYS.map((k) => {
        const all = shown.filter((n) => n.kind === k);
        if (q && all.length === 0) return null;
        // 해준 건 아래로
        const list = k === "idea" ? [...all.filter((n) => !n.done_at), ...all.filter((n) => n.done_at)] : all;
        const limit = splitsByLine(k) ? 20 : PREVIEW;
        const open = !!q || expanded.has(k);
        const visible = open ? list : list.slice(0, limit);
        return (
          <Card key={k} className={cx(list.length === 0 && "!py-3.5")}>
            <div className="flex items-center gap-2">
              <span className="text-lg">{NOTE_KINDS[k].emoji}</span>
              <h2 className="text-[15px] font-bold text-stone-800">{NOTE_KINDS[k].label}</h2>
              {list.length > 0 && <span className="text-xs font-semibold text-stone-400">{list.length}</span>}
              <button
                type="button"
                aria-label={`${NOTE_KINDS[k].label} 적기`}
                onClick={() => write(k)}
                className="ml-auto flex size-9 items-center justify-center rounded-full bg-brand-50 text-brand-500 active:scale-90"
              >
                <Plus className="size-4" strokeWidth={2.5} />
              </button>
            </div>
            {list.length > 0 && (
              <ul className={cx("mt-3", splitsByLine(k) ? "flex flex-wrap gap-2" : "flex flex-col divide-y divide-brand-100/60")}>
                {visible.map((n) => (
                  <NoteItem key={n.id} note={n} onOpen={() => setEditing(n)} />
                ))}
              </ul>
            )}
            {!open && list.length > limit && (
              <button type="button" onClick={() => setExpanded((s) => new Set(s).add(k))} className="mt-2 w-full py-2 text-center text-sm font-semibold text-stone-400">
                {list.length - limit}개 더 보기
              </button>
            )}
          </Card>
        );
      })}

      {editing && <NoteEditor key={editing.id} note={editing} userId={userId} onClose={() => setEditing(null)} />}
    </>
  );
}

function Links({ links }: { links: string[] }) {
  return links.map((u) => (
    <a
      key={u}
      href={u}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-600"
    >
      <ExternalLink className="size-3 shrink-0" /> <span className="truncate">{linkLabel(u)}</span>
    </a>
  ));
}

function NoteItem({ note: n, onOpen }: { note: PartnerNote; onOpen: () => void }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const { text, links } = pullLinks(n.content);

  if (splitsByLine(n.kind)) {
    return (
      <li className="flex max-w-full flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={onOpen}
          className={cx(
            "flex max-w-full items-center gap-1 rounded-2xl px-3.5 py-2 text-left text-sm font-medium active:scale-[0.97]",
            n.kind === "like" ? "bg-brand-50 text-brand-600" : "bg-stone-100 text-stone-600",
          )}
        >
          {n.pinned && <Pin className="size-3 shrink-0" />}
          <span className="min-w-0 break-words">{text || "링크"}</span>
        </button>
        <Links links={links} />
      </li>
    );
  }

  const done = !!n.done_at;
  return (
    <li className="flex items-start gap-2 py-3 first:pt-1 last:pb-0">
      {n.kind === "idea" && (
        <button
          type="button"
          aria-label={done ? "아직 안 해준 걸로 바꾸기" : "해줬어요"}
          aria-pressed={done}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await markNote(n.id, { done: !done }).catch(() => ({ ok: false }));
              setFailed(!res.ok);
            })
          }
          className="-m-2 shrink-0 p-2 disabled:opacity-50"
        >
          <span className={cx("mt-0.5 flex size-5 items-center justify-center rounded-full ring-2", done ? "bg-brand-500 text-onbrand ring-brand-500" : "ring-brand-200")}>
            {done && <Check className="size-3" strokeWidth={3} />}
          </span>
        </button>
      )}
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="block w-full text-left">
          {n.kind === "info" && n.label && <span className="mb-0.5 block text-xs font-semibold text-brand-500">{n.label}</span>}
          <span
            className={cx(
              "whitespace-pre-wrap break-words text-[15px] leading-6",
              n.kind === "letter" ? "line-clamp-3" : "line-clamp-6",
              done ? "text-stone-400 line-through" : "text-stone-800",
            )}
          >
            {n.pinned && <Pin className="mr-1 inline size-3.5 text-brand-500" />}
            {text || "링크"}
          </span>
          {n.kind === "moment" && <span className="mt-0.5 block text-xs text-stone-400">{formatDate(n.created_at)}</span>}
        </button>
        {links.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Links links={links} />
          </div>
        )}
        {failed && <p className="mt-1 text-xs font-semibold text-brand-600">바꾸지 못했어요. 다시 눌러 주세요.</p>}
      </div>
    </li>
  );
}
