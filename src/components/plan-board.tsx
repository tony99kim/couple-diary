"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import { savePlanItems } from "@/app/actions";
import { PlanInfoSheet, PlanItemSheet, PlanTextSheet } from "@/components/plan-sheets";
import { Card, cx } from "@/components/ui";
import { linkLabel } from "@/lib/link-label";
import { dayBlocks, dayLabel, daysLabel, newItemId, nextOption, type Plan, type PlanItem } from "@/lib/plan";

type Open = { sheet: "item"; item: PlanItem; isNew: boolean; near?: string } | { sheet: "text" } | { sheet: "info" } | null;

export function PlanBoard({ plan }: { plan: Plan }) {
  const [open, setOpen] = useState<Open>(null);
  const [items, showItems] = useOptimistic(plan.items);
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  /** 후보 장소 정하기. 정한 곳을 다시 누르면 풀려요. */
  const pick = (item: PlanItem, place: string) => {
    const next = items.map((i) => (i.id === item.id ? { ...i, picked: i.picked === place ? null : place } : i));
    setError(null);
    start(async () => {
      showItems(next);
      const res = await savePlanItems(plan.id, items, next).catch(() => null);
      if (!res?.ok) setError(res?.reason === "stale" ? "그사이 상대가 이 일정을 고쳤어요. 다시 골라 주세요." : "저장하지 못했어요. 다시 눌러 주세요.");
    });
  };

  const add = (day: number) => {
    const last = items.filter((i) => i.day === day).at(-1);
    setOpen({
      sheet: "item",
      isNew: true,
      item: { id: newItemId(), day, option: null, start: last && !last.option ? last.end : null, end: null, title: "", picks: [], picked: null, memo: "" },
    });
  };

  /** 갈림 묶음에 다음 안(C안, D안…)을 하나 더 */
  const addOption = (group: PlanItem[]) => {
    const option = nextOption(group.map((i) => i.option));
    if (!option) return;
    setOpen({
      sheet: "item",
      isNew: true,
      near: group[0].id,
      item: { id: newItemId(), day: group[0].day, option, start: group[0].start, end: null, title: "", picks: [], picked: null, memo: "" },
    });
  };

  // 방금 고른 장소가 저장되기 전에 창을 열어도 그 선택이 빠지지 않게, 지금 보이는 목록을 넘겨요
  const shown = { ...plan, items };
  const close = () => setOpen(null);
  const days = Math.max(plan.days, ...items.map((i) => i.day));

  return (
    <>
      <header className="flex items-start gap-3">
        <button type="button" onClick={() => setOpen({ sheet: "info" })} className="min-w-0 flex-1 text-left" aria-label="이름과 날짜 고치기">
          <span className="block text-sm font-medium text-brand-500">
            {days > 1 ? "✈️" : "💕"} {daysLabel(days)}
            {" · "}
            {plan.start_on ? dayLabel(plan.start_on) : "날짜 정하기"}
          </span>
          <span className="block text-[26px] font-extrabold leading-tight tracking-tight text-stone-900">
            {plan.title} <Pencil className="inline size-4 text-stone-400" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => setOpen({ sheet: "text" })}
          className="mt-1 shrink-0 whitespace-nowrap rounded-full bg-brand-100 px-3.5 py-2 text-sm font-semibold text-brand-600"
        >
          글로 고치기
        </button>
      </header>

      {plan.wish_id && (
        <Link href={`/wish/${plan.wish_id}`} className="-mt-2 self-start text-sm font-semibold text-stone-500">
          📍 위시에서 보기
        </Link>
      )}
      {error && (
        <p role="alert" className="px-1 text-sm font-semibold text-brand-600">
          {error}
        </p>
      )}

      {Array.from({ length: days }, (_, d) => d + 1).map((day) => (
        <Card key={day} className="flex flex-col">
          {days > 1 && (
            <h2 className="mb-4 flex items-baseline gap-2 font-bold text-stone-900">
              {day}일차
              {plan.start_on && <span className="text-sm font-semibold text-stone-500">{dayLabel(plan.start_on, day)}</span>}
            </h2>
          )}
          {dayBlocks(items.filter((i) => i.day === day)).map((b, n) =>
            "common" in b ? (
              <ul key={n}>
                {b.common.map((i) => (
                  <Row key={i.id} item={i} onEdit={() => setOpen({ sheet: "item", item: i, isNew: false })} onPick={(p) => pick(i, p)} />
                ))}
              </ul>
            ) : (
              <OptionBlock key={n} groups={b.options} onAdd={() => addOption(b.options.flatMap((g) => g.items))} onEdit={(i) => setOpen({ sheet: "item", item: i, isNew: false })} onPick={pick} />
            ),
          )}
          <button
            type="button"
            onClick={() => add(day)}
            className="flex items-center justify-center gap-1 rounded-2xl bg-brand-50/70 py-3 text-sm font-semibold text-brand-600 transition active:bg-brand-100"
          >
            <Plus className="size-4" /> 일정 추가
          </button>
        </Card>
      ))}

      {open?.sheet === "item" && <PlanItemSheet key={open.item.id} plan={shown} days={days} item={open.item} isNew={open.isNew} near={open.near} onClose={close} />}
      {open?.sheet === "text" && <PlanTextSheet plan={shown} days={days} onClose={close} />}
      {open?.sheet === "info" && <PlanInfoSheet plan={shown} onClose={close} />}
    </>
  );
}

function OptionBlock({
  groups,
  onAdd,
  onEdit,
  onPick,
}: {
  groups: { option: string; items: PlanItem[] }[];
  onAdd: () => void;
  onEdit: (i: PlanItem) => void;
  onPick: (i: PlanItem, place: string) => void;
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
      <ul>
        {shown.items.map((i) => (
          <Row key={i.id} item={i} onEdit={() => onEdit(i)} onPick={(p) => onPick(i, p)} />
        ))}
      </ul>
    </div>
  );
}

function Row({ item, onEdit, onPick }: { item: PlanItem; onEdit: () => void; onPick: (place: string) => void }) {
  const links = item.memo.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  const memo = item.memo.replace(/https?:\/\/[^\s<>"']+/gi, "").trim();
  return (
    <li className="group relative flex pb-4">
      {/* 다음 일정으로 이어지는 선 */}
      <span aria-hidden className="absolute bottom-[-6px] left-[57px] top-4 w-0.5 bg-brand-100 group-last:hidden" />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onEdit} className="flex w-full text-left">
          <span className="w-11 shrink-0 text-right tabular-nums">
            <span className="block text-sm font-bold leading-5 text-stone-800">{item.start}</span>
            <span className="block text-xs text-stone-500">{item.end}</span>
          </span>
          <span aria-hidden className="relative mx-[9px] mt-[5px] size-2.5 shrink-0 rounded-full bg-brand-500" />
          <span className="min-w-0 flex-1 pl-0.5">
            <span className="block break-words text-[15px] font-semibold leading-5 text-stone-900">{item.title}</span>
            {memo && <span className="mt-0.5 block break-words text-[13px] leading-5 text-stone-500">{memo}</span>}
          </span>
        </button>
        {(item.picks.length > 0 || links.length > 0) && (
          <div className={cx("flex flex-wrap gap-1.5 pl-[74px]", item.end && !memo ? "-mt-1.5" : "mt-2")}>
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
