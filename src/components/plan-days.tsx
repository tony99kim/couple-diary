"use client";

import { useState } from "react";
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type Modifier } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ExternalLink, Lock, Pencil, Plus } from "lucide-react";
import type { PlanResult } from "@/app/actions";
import { PlanComposer, type DraftRow, type Into } from "@/components/plan-composer";
import { PlanItemSheet } from "@/components/plan-sheets";
import type { PickWish } from "@/components/plan-wishes";
import { Tip } from "@/components/tip";
import { ScrollRow } from "@/components/scroll-row";
import { Card, cx } from "@/components/ui";
import { linkLabel, linkName } from "@/lib/link-label";
import { dayBlocks, dayLabel, durationLabel, lateGroups, latestEnd, newItemId, nextOption, optionLabel, overlapOf, personOption, reorderItems, type ParsedPlan, type PlanGroup, type PlanItem, type PlanPerson } from "@/lib/plan";

type Props = {
  items: PlanItem[];
  days: number;
  startOn: string | null;
  wishes: PickWish[];
  people: PlanPerson[];
  /** 보고 있는 사람의 프로필 id */
  me: string;
  /** 후보 장소를 내 것으로 고르기 */
  onPick: (item: PlanItem, place: string) => void;
  /** 바로 바꾸기 (순서, 한 줄 추가). 저장됐는지 알려 줘요. */
  commit: (next: PlanItem[], days?: number) => Promise<boolean>;
  /** 고치기 창에서 저장 */
  save: (base: PlanItem[], next: PlanItem[]) => Promise<PlanResult>;
  /** 날마다 카드로 감쌀지 (만드는 화면은 이미 카드 안이에요) */
  card?: boolean;
  /** 아직 넣지 않고 적는 중인 한 줄 */
  onDraft?: (key: string, row: DraftRow) => void;
  onDate?: (first: ParsedPlan["first"]) => void;
};

/** 날마다의 일정과 한 줄씩 적는 칸. 만들 때와 고칠 때 똑같이 써요. */
export function PlanDays({ items, days, startOn, wishes, people, me, onPick, commit, save, card, onDraft, onDate }: Props) {
  const [open, setOpen] = useState<{ item: PlanItem; isNew: boolean; near?: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // "나누기"를 눌렀지만 아직 일정을 안 넣은 빈 묶음
  const [split, setSplit] = useState<{ day: number; apart: boolean } | null>(null);
  // 지금 펼친 적는 칸. 여러 개가 같이 열려 있으면 어디에 적는지 헷갈려서 하나만 열어요.
  const [writing, setWriting] = useState<{ slot: string | null; tapped?: boolean }>({ slot: !card || items.length === 0 ? "1-" : null });
  const write = (slot: string | null) => setWriting({ slot, tapped: true });
  const slotProps = (slot: string) => ({ slot, open: writing.slot === slot, focus: writing.tapped, onOpen: () => write(slot), onClose: () => write(null) });

  const move = (group: string[], id: string, overId: string) => {
    const next = reorderItems(items, group, id, overId);
    setNotice(next ? null : "시간을 고정한 일정은 건너갈 수 없어요. 옮기려면 고정을 먼저 풀어 주세요.");
    if (next && next !== items) commit(next);
  };
  const create = (day: number, option: string | null, start: string | null, near?: string) =>
    setOpen({ isNew: true, near, item: { id: newItemId(), day, option, start, end: null, title: "", picks: [], picked: null, votes: {}, links: {}, memo: "", fixed: false } });

  /** 갈림 묶음에 다음 안(C안, D안…)을 하나 더 */
  const addOption = (group: PlanItem[]) => {
    const option = nextOption(group.map((i) => i.option));
    if (option) create(group[0].day, option, group[0].start, group[0].id);
  };
  /** 빈 묶음에 첫 일정이 저장되면 진짜 묶음이 그 자리를 이어받아요 */
  const put: Props["commit"] = async (next, more) => {
    const ok = await commit(next, more);
    if (ok) setSplit(null);
    return ok;
  };
  const rows = { onEdit: (item: PlanItem) => setOpen({ item, isNew: false }), pick: { me, people, onPick }, onMove: move };

  return (
    <>
      {notice && (
        <p role="alert" className="px-1 text-sm font-semibold text-danger-600">
          {notice}
        </p>
      )}
      {items.some((i) => i.picks.length > 1) ? (
        <PickTip className={card ? undefined : "mb-4"} />
      ) : (
        items.length > 1 && <Tip id="plan-drag" className={card ? undefined : "mb-4"}>일정을 꾹 눌러 끌면 순서가 바뀌고 시간도 맞춰져요. 살짝 누르면 수정할 수 있어요.</Tip>
      )}
      {Array.from({ length: days }, (_, d) => d + 1).map((day) => {
        const today = items.filter((i) => i.day === day);
        const blocks = dayBlocks(today);
        const empty = split?.day === day && !today.at(-1)?.option;
        if (empty) blocks.push({ options: [], apart: split.apart });
        /** 안마다(사람마다) 이어 적는 칸 */
        const composer = (n: number, groups: PlanGroup[], from: string | null) =>
          function add(option: string) {
            const mine = groups.find((g) => g.option === option)?.items ?? [];
            const near = (mine[0] ?? groups[0]?.items[0])?.id;
            const into: Into = { option, label: optionLabel(option, people), items: mine, near, start: groups[0]?.items[0].start ?? from };
            return <PlanComposer key={option} {...slotProps(`${day}-${n}-${option}`)} day={day} items={items} wishes={wishes} people={people} into={into} commit={put} onDetail={(start) => create(day, option, start, near)} onDraft={onDraft} />;
          };
        const content = (
          <>
            {days > 1 && (
              <h2 className="mb-4 flex items-baseline gap-2 font-bold text-stone-900">
                {day}일차
                {startOn && <span className="text-sm font-semibold text-stone-500">{dayLabel(startOn, day)}</span>}
              </h2>
            )}
            {blocks.map((b, n) => {
              if ("common" in b) return <Rows key={n} id={`plan-${day}-${n}`} items={b.common} {...rows} />;
              const [before, after] = [blocks[n - 1], blocks[n + 1]];
              const add = composer(n, b.options, before && "common" in before ? latestEnd(before.common.slice(-1)) : null);
              const shared = { id: `plan-${day}-${n}`, groups: b.options, composer: add, writing: columnOf(writing.slot, `${day}-${n}-`), onWrite: (option: string) => write(`${day}-${n}-${option}`), ...rows };
              return (
                <div key={n} className="mb-4">
                  {b.apart ? <ApartBlock people={people} {...shared} /> : <OptionBlock onAdd={b.options.length > 0 ? () => addOption(b.options.flatMap((g) => g.items)) : undefined} {...shared} />}
                  {after && "common" in after && <Rejoin apart={b.apart} groups={b.options} meet={after.common[0]} people={people} />}
                </div>
              );
            })}
            {empty ? (
              <button type="button" onClick={() => {
                  setSplit(null);
                  write(`${day}-`);
                }} className="self-start px-1 text-sm font-semibold text-stone-500">
                나누기 취소
              </button>
            ) : (
              <PlanComposer
                {...slotProps(`${day}-`)}
                day={day}
                items={items}
                wishes={wishes}
                people={people}
                commit={commit}
                onDetail={(start) => create(day, null, start)}
                onSplit={(apart) => {
                  setSplit({ day, apart });
                  write(`${day}-${blocks.length}-${apart ? personOption(people[0]) : "A"}`);
                }}
                onDraft={onDraft}
                onDate={onDate}
              />
            )}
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
      {open && <PlanItemSheet key={open.item.id} items={items} days={days} item={open.item} isNew={open.isNew} near={open.near} people={people} save={save} onClose={() => setOpen(null)} />}
    </>
  );
}

/** 펼친 칸이 이 묶음의 것이면 어느 안(사람)인지 */
const columnOf = (slot: string | null, prefix: string) => (slot?.startsWith(prefix) ? slot.slice(prefix.length) : null);

/** 후보 고르기에 필요한 것. 보는 화면과 고치는 화면이 같이 써요. */
export type Pick = { me: string; people: PlanPerson[]; onPick: (item: PlanItem, place: string) => void };

export const PickTip = ({ className }: { className?: string }) => (
  <Tip id="plan-vote" className={className}>
    후보 장소는 각자 하나씩 고를 수 있어요. 둘이 같은 곳을 고르면 “둘 다”로 바뀌고, 다시 누르면 풀려요.
  </Tip>
);

type RowsProps = {
  id: string;
  items: PlanItem[];
  onEdit: (i: PlanItem) => void;
  pick: Pick;
  onMove: (group: string[], id: string, overId: string) => void;
  /** 두 사람 일정을 나란히 놓을 때처럼 좁은 칸 */
  narrow?: boolean;
};
type SplitProps = Omit<RowsProps, "items"> & { groups: PlanGroup[]; composer: (option: string) => React.ReactNode; /** 지금 적는 칸이 열린 안(사람) */ writing: string | null; onWrite: (option: string) => void };

const onlyVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** 이어진 일정들. 꾹 누르면(PC는 바로 끌면) 집어서 순서를 바꿔요. */
function Rows({ id, items, onEdit, pick, onMove, narrow }: RowsProps) {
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
            <Row key={i.id} item={i} narrow={narrow} overlap={overlapOf(items[n - 1], i)} onEdit={() => onEdit(i)} pick={pick} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

/** 둘 중 고르는 A안·B안. 한 안만 있으면 다음 안도 빈칸으로 보여 줘요. */
function OptionBlock({ id, groups, onAdd, composer, writing, onWrite, ...rows }: SplitProps & { onAdd?: () => void }) {
  const [option, setOption] = useState(groups[0]?.option ?? "A");
  const tabs = [...groups];
  while (tabs.length < 2) tabs.push({ option: nextOption(tabs.map((g) => g.option)) ?? "A", items: [] });
  tabs.sort((a, b) => a.option.localeCompare(b.option));
  const shown = tabs.find((g) => g.option === option) ?? tabs[0];
  return (
    <div>
      <ScrollRow className="mb-4" rowClassName="flex gap-1 rounded-full bg-brand-50 p-1">
        {tabs.map((g) => (
          <button
            key={g.option}
            type="button"
            aria-pressed={g === shown}
            onClick={() => {
              setOption(g.option);
              if (writing) onWrite(g.option);
            }}
            className={cx("min-w-14 flex-1 whitespace-nowrap rounded-full py-2 text-sm font-semibold transition", g === shown ? "bg-white text-brand-600 shadow-soft" : "text-stone-500")}
          >
            {g.option}안
          </button>
        ))}
        {onAdd && (
          <button type="button" aria-label="안 추가" onClick={onAdd} className="flex min-w-10 shrink-0 items-center justify-center rounded-full text-brand-600 active:bg-brand-100">
            <Plus className="size-4" />
          </button>
        )}
      </ScrollRow>
      <Rows id={`${id}-${shown.option}`} items={shown.items} {...rows} />
      <div className="flex flex-col gap-2">
        {tabs.map((g) => composer(g.option))}
        {writing !== shown.option && (
          <button type="button" onClick={() => onWrite(shown.option)} className="self-start px-1 py-2 text-[13px] font-semibold text-brand-600">
            + {shown.option}안에 추가
          </button>
        )}
      </div>
    </div>
  );
}

export const TONES = [
  { box: "bg-mint-100/60", name: "text-mint-700", chip: "bg-mint-100 text-mint-700 ring-1 ring-mint-600/40" },
  { box: "bg-brand-50", name: "text-brand-600", chip: "bg-brand-100 text-brand-600 ring-1 ring-brand-300" },
];

export const apartColumns = (people: PlanPerson[], groups: PlanGroup[]) =>
  people.map((p, n) => ({ option: personOption(p), label: p.label, tone: TONES[n % 2] })).filter((c, n) => n < 2 || groups.some((g) => g.option === c.option));

/** 따로 보내는 두 사람의 일정을 나란히 */
function ApartBlock({ id, groups, people, composer, writing, onWrite, ...rows }: SplitProps & { people: PlanPerson[] }) {
  const columns = apartColumns(people, groups);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {columns.map((c) => (
          <section key={c.option} aria-label={`${c.label} 일정`} className={cx("flex min-w-0 flex-col rounded-2xl p-3", c.tone.box, writing === c.option && "ring-2 ring-brand-300")}>
            <h3 className={cx("mb-2 truncate text-sm font-bold", c.tone.name)}>{c.label}</h3>
            <Rows id={`${id}-${c.option}`} items={groups.find((g) => g.option === c.option)?.items ?? []} narrow {...rows} />
            <button
              type="button"
              aria-label={`${c.label} 일정에 추가`}
              aria-expanded={writing === c.option}
              onClick={() => onWrite(c.option)}
              className={cx("mt-auto self-start py-1 text-[13px] font-semibold", c.tone.name)}
            >
              {writing === c.option ? "↓ 적는 중" : "+ 추가"}
            </button>
          </section>
        ))}
      </div>
      <div className="mt-2 flex flex-col gap-2 empty:hidden">{columns.map((c) => composer(c.option))}</div>
    </div>
  );
}

/** 나뉜 일정이 끝나고 다시 함께 하는 자리. 그 시간보다 늦게 끝나는 쪽이 있으면 알려 줘요. */
export function Rejoin({ apart, groups, meet, people }: { apart: boolean; groups: PlanGroup[]; meet: PlanItem; people: PlanPerson[] }) {
  return (
    <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-center text-[13px] font-semibold leading-5 text-amber-700">
      <p>{!apart ? "여기부터 다시 함께" : meet.start ? `${meet.start}에 다시 만나요` : "여기서 다시 만나요"}</p>
      {lateGroups(groups, meet).map((l) => (
        <p key={l.option} className="text-xs leading-5">
          ⏰ {optionLabel(l.option, people)}: {apart ? "만나는 시간보다" : "다음 일정보다"} {durationLabel(l.min)} 늦게 끝나요
        </p>
      ))}
    </div>
  );
}

function Row({ item, overlap, narrow, onEdit, pick }: { item: PlanItem; overlap: number; narrow?: boolean; onEdit: () => void; pick: Pick }) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...listeners}
      // 꾹 누르는 동안 글자 선택이나 링크 메뉴가 뜨지 않게
      className={cx("group relative flex touch-manipulation select-none pb-4 [-webkit-touch-callout:none]", isDragging && "z-10 rounded-2xl bg-white pt-3 shadow-soft ring-2 ring-brand-300")}
    >
      {!narrow && !isDragging && <RowLine />}
      <RowBody item={item} overlap={overlap} narrow={narrow} pick={pick} button={{ ref: setActivatorNodeRef, "aria-describedby": attributes["aria-describedby"], onClick: onEdit }} />
    </li>
  );
}

/** 다음 일정으로 이어지는 선 */
export const RowLine = () => <span aria-hidden className="absolute bottom-[-6px] left-[57px] top-4 w-0.5 bg-brand-100 group-last:hidden" />;

type RowBodyProps = {
  item: PlanItem;
  overlap: number;
  narrow?: boolean;
  /** 고치는 화면에서만. 없으면 보기만 해요. */
  button?: React.ComponentProps<"button">;
  pick: Pick;
};

/** 일정 한 줄의 내용. 보는 화면과 고치는 화면이 같이 써요. */
export function RowBody({ item, overlap, narrow, button, pick }: RowBodyProps) {
  const links = item.memo.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  const memo = item.memo.replace(/https?:\/\/[^\s<>"']+/gi, "").trim();
  const line = cx("w-full text-left", !narrow && "flex");
  const text = (
    <>
      {narrow ? (
        item.start && (
          <span className="block text-xs font-bold leading-5 tabular-nums text-stone-600">
            {item.start}
            {item.end && ` ~ ${item.end}`}
          </span>
        )
      ) : (
        <>
          <span className="w-11 shrink-0 text-right tabular-nums">
            <span className="block text-sm font-bold leading-5 text-stone-800">{item.start}</span>
            <span className="block text-xs text-stone-500">{item.end}</span>
          </span>
          <span aria-hidden className="relative mx-[9px] mt-[5px] size-2.5 shrink-0 rounded-full bg-brand-500" />
        </>
      )}
      <span className={cx("min-w-0 flex-1", !narrow && "pl-0.5")}>
        <span className="block break-words text-[15px] font-semibold leading-5 text-stone-900">
          {item.title}
          {button && item.fixed && <Lock aria-label="시간 고정" className="ml-1 inline size-3.5 text-brand-500" />}
        </span>
        {overlap > 0 && <span className="mt-0.5 block text-xs font-semibold leading-5 text-amber-600">앞 일정과 {durationLabel(overlap)} 겹쳐요</span>}
        {memo && <span className="mt-0.5 block whitespace-pre-line break-words text-[13px] leading-5 text-stone-500">{memo}</span>}
      </span>
      {button && !narrow && <Pencil aria-hidden className="ml-2 mt-0.5 size-3.5 shrink-0 text-stone-400" />}
    </>
  );
  return (
    <div className="min-w-0 flex-1">
      {button ? (
        <button type="button" {...button} className={line}>
          {text}
        </button>
      ) : (
        <div className={line}>{text}</div>
      )}
      {(item.picks.length > 0 || links.length > 0) && (
        <div className={cx("flex flex-wrap gap-1.5", !narrow && "pl-[74px]", !narrow && item.end && !memo && !overlap ? "-mt-1.5" : "mt-2")}>
          {item.picks.map((p) => (
            <PickChip key={p} item={item} place={p} narrow={narrow} {...pick} />
          ))}
          {links.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label={linkLabel(url)}
              className={cx("inline-flex max-w-full items-center gap-1 rounded-full py-1.5 text-[13px] font-semibold text-brand-600", narrow ? "bg-white px-2.5" : "bg-brand-50 px-3")}
            >
              <ExternalLink className="size-3.5 shrink-0" /> <span className="min-w-0 truncate">{linkName(url)}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/** 후보 장소 하나. 고른 사람의 색과 이름이 붙고, 둘 다 고른 곳은 진하게 보여요. */
function PickChip({ item, place, narrow, me, people, onPick }: Pick & { item: PlanItem; place: string; narrow?: boolean }) {
  const mine = item.votes[me] === place;
  const who = people.flatMap((p, n) => (item.votes[p.id] === place ? [{ label: p.id === me ? "나" : p.label, tone: TONES[n % 2] }] : []));
  const both = who.length > 1;
  const url = item.links[place];
  return (
    <span
      className={cx(
        "inline-flex min-w-0 max-w-full items-stretch rounded-full text-[13px] font-semibold transition",
        both ? "bg-brand-500 text-onbrand" : who[0] ? who[0].tone.chip : item.picked === place ? "bg-brand-100 text-brand-600" : narrow ? "bg-white text-stone-500" : "bg-stone-100 text-stone-500",
      )}
    >
      <button type="button" aria-pressed={mine} onClick={() => onPick(item, place)} className={cx("flex min-w-0 items-center gap-1.5 py-1.5 pl-3 text-left transition active:scale-[0.97]", url ? "pr-2" : who[0] ? "pr-1.5" : "pr-3")}>
        <span className="min-w-0 break-words break-keep">
          {!who[0] && item.picked === place && "✓ "}
          {place}
        </span>
        {who[0] && <span className={cx("max-w-20 shrink-0 truncate rounded-full bg-white px-2 py-0.5 text-[11px] font-bold", both && "text-brand-600")}>{both ? "💞 둘 다" : `✓ ${who[0].label}`}</span>}
      </button>
      {url && (
        <a href={url} target="_blank" rel="noreferrer" aria-label={`${place} ${linkLabel(url)}`} className={cx("flex shrink-0 items-center rounded-r-full border-l border-current/15 pl-2 pr-3", !who[0] && "text-brand-600")}>
          <ExternalLink className="size-3.5" />
        </a>
      )}
    </span>
  );
}
