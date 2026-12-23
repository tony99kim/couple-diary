"use client";

import { useState } from "react";
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type Modifier } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ExternalLink, Lock, Plus } from "lucide-react";
import type { PlanResult } from "@/app/actions";
import { PlanComposer } from "@/components/plan-composer";
import { PlanItemSheet } from "@/components/plan-sheets";
import type { PickWish } from "@/components/plan-wishes";
import { Tip } from "@/components/tip";
import { Card, cx } from "@/components/ui";
import { linkLabel } from "@/lib/link-label";
import { dayBlocks, dayLabel, durationLabel, newItemId, nextOption, overlapOf, reorderItems, type ParsedPlan, type PlanItem } from "@/lib/plan";

type Props = {
  items: PlanItem[];
  days: number;
  startOn: string | null;
  wishes: PickWish[];
  /** 바로 바꾸기 (후보 고르기, 순서, 한 줄 추가). 저장됐는지 알려 줘요. */
  commit: (next: PlanItem[], days?: number) => Promise<boolean>;
  /** 고치기 창에서 저장 */
  save: (base: PlanItem[], next: PlanItem[]) => Promise<PlanResult>;
  /** 날마다 카드로 감쌀지 (만드는 화면은 이미 카드 안이에요) */
  card?: boolean;
  /** 아직 넣지 않고 적는 중인 한 줄 */
  onDraft?: (day: number, items: PlanItem[]) => void;
  onDate?: (first: ParsedPlan["first"]) => void;
};

/** 날마다의 일정과 한 줄씩 적는 칸. 만들 때와 고칠 때 똑같이 써요. */
export function PlanDays({ items, days, startOn, wishes, commit, save, card, onDraft, onDate }: Props) {
  const [open, setOpen] = useState<{ item: PlanItem; isNew: boolean; near?: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /** 후보 장소 정하기. 정한 곳을 다시 누르면 풀려요. */
  const pick = (item: PlanItem, place: string) => commit(items.map((i) => (i.id === item.id ? { ...i, picked: i.picked === place ? null : place } : i)));
  const move = (group: string[], id: string, overId: string) => {
    const next = reorderItems(items, group, id, overId);
    setNotice(next ? null : "시간을 고정한 일정은 건너갈 수 없어요. 옮기려면 고정을 먼저 풀어 주세요.");
    if (next && next !== items) commit(next);
  };
  const create = (day: number, option: string | null, start: string | null, near?: string) =>
    setOpen({ isNew: true, near, item: { id: newItemId(), day, option, start, end: null, title: "", picks: [], picked: null, memo: "", fixed: false } });

  /** 갈림 묶음에 다음 안(C안, D안…)을 하나 더 */
  const addOption = (group: PlanItem[]) => {
    const option = nextOption(group.map((i) => i.option));
    if (option) create(group[0].day, option, group[0].start, group[0].id);
  };
  const rows = { onEdit: (item: PlanItem) => setOpen({ item, isNew: false }), onPick: pick, onMove: move };

  return (
    <>
      {notice && (
        <p role="alert" className="px-1 text-sm font-semibold text-brand-600">
          {notice}
        </p>
      )}
      {items.some((i) => i.picks.length > 1 && !i.picked) ? (
        <Tip id="plan-pick" className={card ? undefined : "mb-4"}>후보 장소는 누르면 그곳으로 정해지고, 다시 누르면 풀려요.</Tip>
      ) : (
        items.length > 1 && <Tip id="plan-drag" className={card ? undefined : "mb-4"}>일정을 꾹 눌러 끌면 순서가 바뀌고 시간도 맞춰져요. 살짝 누르면 고칠 수 있어요.</Tip>
      )}
      {Array.from({ length: days }, (_, d) => d + 1).map((day) => {
        const content = (
          <>
            {days > 1 && (
              <h2 className="mb-4 flex items-baseline gap-2 font-bold text-stone-900">
                {day}일차
                {startOn && <span className="text-sm font-semibold text-stone-500">{dayLabel(startOn, day)}</span>}
              </h2>
            )}
            {dayBlocks(items.filter((i) => i.day === day)).map((b, n) =>
              "common" in b ? (
                <Rows key={n} id={`plan-${day}-${n}`} items={b.common} {...rows} />
              ) : (
                <OptionBlock key={n} id={`plan-${day}-${n}`} groups={b.options} onAdd={() => addOption(b.options.flatMap((g) => g.items))} {...rows} />
              ),
            )}
            <PlanComposer day={day} items={items} wishes={wishes} commit={commit} onDetail={(option, start) => create(day, option, start)} onDraft={onDraft} onDate={onDate} />
          </>
        );
        return card ? (
          <Card key={day} className="flex flex-col">
            {content}
          </Card>
        ) : (
          <div key={day} className={cx("flex flex-col px-1", day > 1 && "mt-3 border-t border-brand-100 pt-5")}>
            {content}
          </div>
        );
      })}
      {open && <PlanItemSheet key={open.item.id} items={items} days={days} item={open.item} isNew={open.isNew} near={open.near} save={save} onClose={() => setOpen(null)} />}
    </>
  );
}

type RowsProps = {
  id: string;
  items: PlanItem[];
  onEdit: (i: PlanItem) => void;
  onPick: (i: PlanItem, place: string) => void;
  onMove: (group: string[], id: string, overId: string) => void;
};

const onlyVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** 이어진 일정들. 꾹 누르면(PC는 바로 끌면) 집어서 순서를 바꿔요. */
function Rows({ id, items, onEdit, onPick, onMove }: RowsProps) {
  const sensors = useSensors(
    // 꾹 눌러야 집혀요. 그 전에 손가락이 움직이면 평소처럼 화면이 내려가요.
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // 엔터는 고치기 창을 여는 키라서, 키보드로 집을 때는 스페이스만 써요
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );
  const ids = items.map((i) => i.id);
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[onlyVertical]}
      accessibility={{ screenReaderInstructions: { draggable: "스페이스를 누르면 일정을 집고, 방향키로 옮긴 뒤 스페이스로 내려놓아요." } }}
      onDragStart={() => navigator.vibrate?.(15)}
      onDragEnd={({ active, over }) => over && over.id !== active.id && onMove(ids, String(active.id), String(over.id))}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul>
          {items.map((i, n) => (
            <Row key={i.id} item={i} overlap={overlapOf(items[n - 1], i)} onEdit={() => onEdit(i)} onPick={(p) => onPick(i, p)} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function OptionBlock({
  id,
  groups,
  onAdd,
  ...rows
}: Omit<RowsProps, "items"> & {
  groups: { option: string; items: PlanItem[] }[];
  onAdd: () => void;
}) {
  const [option, setOption] = useState(groups[0].option);
  const shown = groups.find((g) => g.option === option) ?? groups[0];
  return (
    <div className="mb-4">
      <div className="mb-4 flex gap-1 overflow-x-auto rounded-full bg-brand-50 p-1 [scrollbar-width:none]">
        {groups.map((g) => (
          <button
            key={g.option}
            type="button"
            aria-pressed={g === shown}
            onClick={() => setOption(g.option)}
            className={cx("min-w-14 flex-1 whitespace-nowrap rounded-full py-2 text-sm font-semibold transition", g === shown ? "bg-white text-brand-600 shadow-soft" : "text-stone-500")}
          >
            {g.option}안
          </button>
        ))}
        <button type="button" aria-label="안 추가" onClick={onAdd} className="flex min-w-10 shrink-0 items-center justify-center rounded-full text-brand-600 active:bg-brand-100">
          <Plus className="size-4" />
        </button>
      </div>
      <Rows id={`${id}-${shown.option}`} items={shown.items} {...rows} />
    </div>
  );
}

function Row({ item, overlap, onEdit, onPick }: { item: PlanItem; overlap: number; onEdit: () => void; onPick: (place: string) => void }) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const links = item.memo.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  const memo = item.memo.replace(/https?:\/\/[^\s<>"']+/gi, "").trim();
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...listeners}
      // 꾹 누르는 동안 글자 선택이나 링크 메뉴가 뜨지 않게
      className={cx("group relative flex touch-manipulation select-none pb-4 [-webkit-touch-callout:none]", isDragging && "z-10 rounded-2xl bg-white pt-3 shadow-soft ring-2 ring-brand-300")}
    >
      {/* 다음 일정으로 이어지는 선 */}
      <span aria-hidden className={cx("absolute bottom-[-6px] left-[57px] top-4 w-0.5 bg-brand-100 group-last:hidden", isDragging && "hidden")} />
      <div className="min-w-0 flex-1">
        <button ref={setActivatorNodeRef} type="button" aria-describedby={attributes["aria-describedby"]} onClick={onEdit} className="flex w-full text-left">
          <span className="w-11 shrink-0 text-right tabular-nums">
            <span className="block text-sm font-bold leading-5 text-stone-800">{item.start}</span>
            <span className="block text-xs text-stone-500">{item.end}</span>
          </span>
          <span aria-hidden className="relative mx-[9px] mt-[5px] size-2.5 shrink-0 rounded-full bg-brand-500" />
          <span className="min-w-0 flex-1 pl-0.5">
            <span className="block break-words text-[15px] font-semibold leading-5 text-stone-900">
              {item.title}
              {item.fixed && <Lock aria-label="시간 고정" className="ml-1 inline size-3.5 text-brand-500" />}
            </span>
            {overlap > 0 && <span className="mt-0.5 block text-xs font-semibold leading-5 text-amber-600">앞 일정과 {durationLabel(overlap)} 겹쳐요</span>}
            {memo && <span className="mt-0.5 block break-words text-[13px] leading-5 text-stone-500">{memo}</span>}
          </span>
        </button>
        {(item.picks.length > 0 || links.length > 0) && (
          <div className={cx("flex flex-wrap gap-1.5 pl-[74px]", item.end && !memo && !overlap ? "-mt-1.5" : "mt-2")}>
            {item.picks.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={item.picked === p}
                onClick={() => onPick(p)}
                className={cx(
                  "rounded-full px-3 py-1.5 text-left text-[13px] font-semibold transition active:scale-[0.97]",
                  item.picked === p ? "bg-brand-100 text-brand-600" : "bg-stone-100 text-stone-500",
                )}
              >
                {item.picked === p && "✓ "}
                {p}
              </button>
            ))}
            {links.map((url) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-[13px] font-semibold text-brand-600">
                <ExternalLink className="size-3.5" /> {linkLabel(url)}
              </a>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
