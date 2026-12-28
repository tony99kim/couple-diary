"use client";

import { useState, useTransition } from "react";
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, type SortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ExternalLink, Pin } from "lucide-react";
import { markNote } from "@/app/actions";
import { cx } from "@/components/ui";
import { linkLabel } from "@/lib/link-label";
import { formatDate } from "@/lib/time";
import { NOTE_ANSWERS, pullLinks, type NoteForm, type NoteKind, type PartnerNote } from "@/lib/notes";

/** 세로 목록에서는 위아래로만 움직여요 */
const onlyVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** 알약 모양은 길이가 달라서 서로 밀면 겹쳐 보여요. 나머지는 그대로 두고 들어갈 자리만 막대로 보여 줘요. */
const stayPut: SortingStrategy = () => null;

/** 고정한 노트는 늘 위, 체크한 건 늘 아래라서 같은 묶음 안에서만 자리를 바꿔요 */
const groupOf = (n: PartnerNote, form: NoteForm) => `${n.pinned}-${form === "check" && !!n.done_at}`;

type Props = {
  kind: NoteKind;
  form: NoteForm;
  notes: PartnerNote[];
  /** 검색 중에는 일부만 보여서 순서를 못 바꿔요 */
  sortable: boolean;
  onOpen: (n: PartnerNote) => void;
  /** 노트를 집어 들었을 때 (접힌 목록을 펼쳐요) */
  onLift: () => void;
  onMove: (ids: string[]) => void;
  partnerName: string;
};

/** 분류 하나의 노트 목록. 꾹 누르면(PC는 바로 끌면) 집어서 옮길 수 있어요. */
export function NoteList({ kind, form, notes, sortable, onOpen, onLift, onMove, partnerName }: Props) {
  const pills = form === "pill";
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
      modifiers={pills ? undefined : [onlyVertical]}
      accessibility={{ screenReaderInstructions: { draggable: "스페이스를 누르면 노트를 집고, 방향키로 옮긴 뒤 스페이스로 내려놓아요." } }}
      onDragStart={() => {
        navigator.vibrate?.(15);
        onLift();
      }}
      onDragEnd={({ active, over }) => {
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
      <SortableContext items={notes.map((n) => n.id)} strategy={pills ? stayPut : verticalListSortingStrategy}>
        <ul className={cx("mt-3", pills ? "flex flex-wrap gap-2" : "flex flex-col divide-y divide-brand-100/60")}>
          {notes.map((n) => (
            <NoteItem key={n.id} note={n} form={form} sortable={sortable} partnerName={partnerName} onOpen={() => onOpen(n)} />
          ))}
        </ul>
      </SortableContext>
      {/* 조각 안에는 자리가 없어서 덧붙인 한 줄은 아래에 모아요 */}
      {pills &&
        notes.map(
          (n) =>
            n.shown &&
            n.answer?.memo && (
              <p key={n.id} className="mt-2 rounded-2xl bg-brand-50/70 px-3 py-2 text-[13px] leading-5 text-stone-700">
                <span className="block truncate font-bold text-brand-600">
                  {partnerName} {NOTE_ANSWERS[n.answer.answer].emoji} {n.content}
                </span>
                <span className="block break-words">{n.answer.memo}</span>
              </p>
            ),
        )}
    </DndContext>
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
function ShownMark({ note: n, partnerName }: { note: PartnerNote; partnerName: string }) {
  if (!n.shown) return null;
  const a = n.answer && NOTE_ANSWERS[n.answer.answer];
  return (
    <span role="img" aria-label={a ? `${partnerName}의 답: ${a.label}` : `${partnerName}에게 보여주는 노트`} className="shrink-0 text-xs">
      {a ? a.emoji : "💌"}
    </span>
  );
}

function NoteItem({ note: n, form, sortable, partnerName, onOpen }: { note: PartnerNote; form: NoteForm; sortable: boolean; partnerName: string; onOpen: () => void }) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, isOver, activeIndex, index } = useSortable({ id: n.id, disabled: !sortable });
  const drag = {
    ref: setNodeRef,
    style: { transform: CSS.Translate.toString(transform), transition },
    ...listeners,
  };
  // 꾹 누르는 동안 글자 선택이나 링크 메뉴가 뜨지 않게
  const dragClass = cx(sortable && "touch-manipulation select-none [-webkit-touch-callout:none]", isDragging && "relative z-10");
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const { text, links } = pullLinks(n.content);

  if (form === "pill") {
    return (
      <li {...drag} className={cx("flex max-w-full flex-wrap items-center gap-1", dragClass, isOver && !isDragging && "relative")}>
        {isOver && !isDragging && <span aria-hidden className={cx("absolute inset-y-0.5 w-1 rounded-full bg-brand-500", activeIndex > index ? "-left-1.5" : "-right-1.5")} />}
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-describedby={attributes["aria-describedby"]}
          onClick={onOpen}
          className={cx(
            "flex max-w-full items-center gap-1 rounded-2xl px-3.5 py-2 text-left text-sm font-medium active:scale-[0.97]",
            n.kind === "dislike" ? "bg-stone-100 text-stone-600" : "bg-brand-50 text-brand-600",
            isDragging && "shadow-soft ring-2 ring-brand-300",
          )}
        >
          {n.pinned && <Pin className="size-3 shrink-0" />}
          <span className="line-clamp-3 min-w-0 break-words">
            {n.label && <span className="font-bold">{n.label} </span>}
            {text || "링크"}
          </span>
          <ShownMark note={n} partnerName={partnerName} />
        </button>
        <Links links={links} />
      </li>
    );
  }

  const done = form === "check" && !!n.done_at;
  return (
    <li {...drag} className={cx("flex items-start gap-2 py-3", dragClass, isDragging && "-mx-3 rounded-2xl bg-white px-3 shadow-soft ring-2 ring-brand-300")}>
      {form === "check" && (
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
          className="-m-2 shrink-0 p-2 disabled:opacity-50"
        >
          <span className={cx("mt-0.5 flex size-5 items-center justify-center rounded-full ring-2", done ? "bg-brand-500 text-onbrand ring-brand-500" : "ring-brand-200")}>
            {done && <Check className="size-3" strokeWidth={3} />}
          </span>
        </button>
      )}
      <div className="min-w-0 flex-1">
        <button ref={setActivatorNodeRef} type="button" aria-describedby={attributes["aria-describedby"]} onClick={onOpen} className="block w-full text-left">
          {n.label && <span className="mb-0.5 block text-xs font-semibold text-brand-500">{n.label}</span>}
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
          {form === "date" && <span className="mt-0.5 block text-xs text-stone-400">{formatDate(n.created_at)}</span>}
        </button>
        {links.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Links links={links} />
          </div>
        )}
        {n.shown &&
          (n.answer ? (
            <p className="mt-2 rounded-2xl bg-brand-50/70 px-3 py-2 text-[13px] leading-5 text-stone-700">
              <span className="block font-bold text-brand-600">
                {partnerName} {NOTE_ANSWERS[n.answer.answer].emoji} {NOTE_ANSWERS[n.answer.answer].label}
              </span>
              {n.answer.memo && <span className="block break-words">{n.answer.memo}</span>}
            </p>
          ) : (
            <p className="mt-1 text-xs text-stone-400">💌 {partnerName}에게 보여줬어요. 아직 답이 없어요</p>
          ))}
        {failed && <p className="mt-1 text-xs font-semibold text-danger-600">바꾸지 못했어요. 다시 눌러 주세요.</p>}
      </div>
    </li>
  );
}
