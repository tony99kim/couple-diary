"use client";

import { useState, useTransition, type ReactNode } from "react";
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, rectSortingStrategy, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ExternalLink, Pin } from "lucide-react";
import { markNote } from "@/app/actions";
import { cx } from "@/components/ui";
import { linkLabel } from "@/lib/link-label";
import { holdClass, swallowClick, useLongPress } from "@/lib/use-long-press";
import { shortDate } from "@/lib/time";
import { NOTE_ANSWERS, pullLinks, type NoteForm, type NoteKind, type PartnerNote } from "@/lib/notes";

/** 세로 목록에서는 위아래로만 움직여요 */
const onlyVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** 고정한 노트는 늘 위, 체크한 건 늘 아래라서 같은 묶음 안에서만 자리를 바꿔요 */
const groupOf = (n: PartnerNote, form: NoteForm) => `${n.pinned}-${form === "check" && !!n.done_at}`;

type Props = {
  kind: NoteKind;
  form: NoteForm;
  notes: PartnerNote[];
  /** 검색 중에는 일부만 보여서 순서를 못 바꿔요. 그때는 꾹 누르면 바로 고르기가 켜져요 */
  sortable: boolean;
  onOpen: (n: PartnerNote) => void;
  /** 꾹 눌렀을 때: 그 노트를 골라 둔 채로 여러 개 고르기를 켜요 */
  onPick?: (n: PartnerNote) => void;
  /** 여러 분류를 같이 볼 때 줄 앞에 붙일 분류 그림. 없으면 분류 하나만 보는 중이라 글을 더 길게 보여 줘요 */
  emoji?: string;
  /** 전체에서처럼 한 줄로 짧게 */
  short?: boolean;
  onMove: (ids: string[]) => void;
  partnerName: string;
};

type SortProps = Pick<Props, "kind" | "form" | "notes" | "onPick" | "onMove"> & { /** 옆으로도 이어지는 줄인지 */ wrap?: boolean; children: ReactNode };

/** 꾹 눌러 끌면(PC는 바로 끌면) 자리를 옮기고, 끌지 않고 손을 떼면 여러 개 고르기가 켜져요. */
function SortNotes({ kind, form, notes, wrap, onPick, onMove, children }: SortProps) {
  const sensors = useSensors(
    // 꾹 눌러야 집혀요. 그 전에 손가락이 움직이면 평소처럼 화면이 내려가요.
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // 엔터는 노트 열기라서, 키보드로 집을 때는 스페이스만 써요
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );
  return (
    <DndContext
      id={`notes-${kind}`}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={wrap ? undefined : [onlyVertical]}
      accessibility={{ screenReaderInstructions: { draggable: "스페이스를 누르면 노트를 집고, 방향키로 옮긴 뒤 스페이스로 내려놓아요." } }}
      onDragStart={() => void navigator.vibrate?.(15)}
      onDragEnd={({ active, over, delta, activatorEvent }) => {
        // 손가락으로 꾹 눌렀다가 끌지 않고 뗐으면 옮기려던 게 아니에요
        const held = notes.find((n) => n.id === active.id);
        if (onPick && held && "touches" in activatorEvent && Math.hypot(delta.x, delta.y) < 8) {
          swallowClick();
          setTimeout(() => window.dispatchEvent(new PointerEvent("pointerup")));
          return onPick(held);
        }
        const from = notes.findIndex((n) => n.id === active.id);
        const to = notes.findIndex((n) => n.id === over?.id);
        if (from < 0 || to < 0) return;
        // 다른 묶음 위에 놓으면 내 묶음의 가장 가까운 자리로
        const group = groupOf(notes[from], form);
        const first = notes.findIndex((n) => groupOf(n, form) === group);
        const last = notes.findLastIndex((n) => groupOf(n, form) === group);
        const target = Math.min(Math.max(to, first), last);
        if (target !== from) onMove(arrayMove(notes, from, target).map((n) => n.id));
      }}
    >
      <SortableContext items={notes.map((n) => n.id)} strategy={wrap ? rectSortingStrategy : verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** 분류 하나의 노트 목록 */
export function NoteList({ kind, form, notes, sortable, emoji, short, onOpen, onPick, onMove, partnerName }: Props) {
  return (
    <SortNotes kind={kind} form={form} notes={notes} onPick={onPick} onMove={onMove}>
      <ul className="flex flex-col divide-y divide-brand-100/60">
        {notes.map((n) => (
          <NoteItem key={n.id} note={n} form={form} emoji={emoji} short={short} sortable={sortable} partnerName={partnerName} onOpen={() => onOpen(n)} onHold={onPick && !sortable ? () => onPick(n) : undefined} />
        ))}
      </ul>
    </SortNotes>
  );
}

/** 보여준 글은 분홍 바탕, 나만 보는 글은 흰 바탕에 회색 테두리 */
export const shownTint = (shown: boolean) => (shown ? "bg-brand-100" : "bg-white ring-1 ring-inset ring-stone-200");

type PillsProps = Pick<Props, "kind" | "form" | "notes" | "onOpen" | "onPick" | "onMove" | "partnerName"> & { more: number; onMore: () => void };

/** 전체에서 짧은 단어 분류는 옆으로 이어서 보여 줘요 */
export function NotePills({ kind, form, notes, more, onOpen, onPick, onMove, onMore, partnerName }: PillsProps) {
  return (
    <SortNotes wrap kind={kind} form={form} notes={notes} onPick={onPick} onMove={onMove}>
      <ul className="flex flex-wrap gap-1.5">
        {notes.map((n) => (
          <NotePill key={n.id} note={n} partnerName={partnerName} onOpen={() => onOpen(n)} />
        ))}
        {more > 0 && (
          <li>
            <button type="button" onClick={onMore} className="rounded-full px-3 py-1.5 text-sm font-semibold leading-6 text-stone-400">
              {more}개 더 보기
            </button>
          </li>
        )}
      </ul>
    </SortNotes>
  );
}

function NotePill({ note: n, partnerName, onOpen }: { note: PartnerNote; partnerName: string; onOpen: () => void }) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: n.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} {...listeners} className={cx("max-w-full", holdClass, isDragging && "relative z-10")}>
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        onClick={onOpen}
        className={cx("flex max-w-full items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[15px] leading-6 text-stone-800", shownTint(n.shown), isDragging && "shadow-soft !ring-2 !ring-brand-300")}
      >
        {n.pinned && <Pin aria-label="고정함" className="size-3.5 shrink-0 text-brand-500" />}
        <span className="truncate">
          {n.label && <span className="font-semibold text-stone-500">{n.label} </span>}
          {pullLinks(n.content).text || "링크"}
        </span>
        <ShownMark note={n} partnerName={partnerName} />
      </button>
    </li>
  );
}

export function Links({ links }: { links: string[] }) {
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

/** 보여준 노트에 붙는 표시: 답이 없으면 💌, 있으면 상대의 답 */
export function ShownMark({ note: n, partnerName }: { note: PartnerNote; partnerName: string }) {
  if (!n.shown) return null;
  const a = n.answer && NOTE_ANSWERS[n.answer.answer];
  return (
    <span role="img" aria-label={a ? `${partnerName}의 답: ${a.label}` : `${partnerName}에게 보여주는 노트`} className="shrink-0 text-xs leading-6">
      {a ? a.emoji : "💌"}
    </span>
  );
}

type ItemProps = { note: PartnerNote; form: NoteForm; emoji?: string; short?: boolean; sortable: boolean; partnerName: string; onOpen: () => void; onHold?: () => void };

function NoteItem({ note: n, form, emoji, short, sortable, partnerName, onOpen, onHold }: ItemProps) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: n.id, disabled: !sortable });
  const hold = useLongPress(onHold);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const { text, links } = pullLinks(n.content);
  const done = form === "check" && !!n.done_at;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...listeners}
      {...hold}
      className={cx(
        "flex items-start gap-3",
        // 꾹 누르는 동안 글자 선택이나 링크 메뉴가 뜨지 않게
        (sortable || onHold) && holdClass,
        isDragging && "relative z-10 -mx-3 rounded-2xl bg-white px-3 shadow-soft ring-2 ring-brand-300",
      )}
    >
      {emoji ? (
        <span aria-hidden className="py-3 text-base leading-6">
          {emoji}
        </span>
      ) : (
        form === "check" && (
          <button
            type="button"
            aria-label={done ? "체크 풀기" : "체크하기"}
            aria-pressed={done}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await markNote(n.id, { done: !done }).catch(() => ({ ok: false }));
                setFailed(!res.ok);
              })
            }
            className="-mx-2 shrink-0 px-2 py-3 disabled:opacity-50"
          >
            <span className={cx("my-0.5 flex size-5 items-center justify-center rounded-full ring-2", done ? "bg-brand-500 text-onbrand ring-brand-500" : "ring-brand-200")}>
              {done && <Check className="size-3" strokeWidth={3} />}
            </span>
          </button>
        )
      )}
      <div className="min-w-0 flex-1">
        <button ref={setActivatorNodeRef} type="button" aria-describedby={attributes["aria-describedby"]} onClick={onOpen} className="flex w-full items-start gap-2 py-3 text-left">
          <span className={cx("min-w-0 flex-1 whitespace-pre-wrap break-words text-[15px] leading-6", emoji || short ? "line-clamp-1" : "line-clamp-4", done ? "text-stone-400 line-through" : "text-stone-800")}>
            {n.pinned && <Pin aria-label="고정함" className="mr-1 inline size-3.5 text-brand-500" />}
            {n.label && <span className="font-semibold text-stone-500">{n.label} </span>}
            {text || "링크"}
          </span>
          {form === "date" && <span className="shrink-0 text-xs leading-6 text-stone-400">{shortDate(n.created_at)}</span>}
          {n.shown && (
            <span className="flex shrink-0 rounded-full bg-brand-100 px-1.5">
              <ShownMark note={n} partnerName={partnerName} />
            </span>
          )}
        </button>
        {links.length > 0 && (
          <div className="-mt-1 flex flex-wrap gap-1.5 pb-3">
            <Links links={links} />
          </div>
        )}
        {failed && <p className="pb-3 text-xs font-semibold text-danger-600">바꾸지 못했어요. 다시 눌러 주세요.</p>}
      </div>
    </li>
  );
}
