"use client";

import { useState } from "react";
import { PickTip, Rejoin, RowBody, RowLine, apartColumns, type Pick } from "@/components/plan-days";
import { ScrollRow } from "@/components/scroll-row";
import { Card, cx } from "@/components/ui";
import { dayBlocks, dayLabel, overlapOf, type PlanGroup, type PlanItem } from "@/lib/plan";

/** 저장된 일정표를 보는 화면. 적는 칸 없이 시간과 할 일, 링크만 보이고, 후보 장소는 여기서도 바로 골라요. */
export function PlanView({ items, days, startOn, pick }: { items: PlanItem[]; days: number; startOn: string | null; pick: Pick }) {
  const { people } = pick;
  const cards = Array.from({ length: days }, (_, d) => d + 1).map((day) => {
    const blocks = dayBlocks(items.filter((i) => i.day === day));
    return (
      <Card key={day} className="flex flex-col">
        {days > 1 && (
          <h2 className="mb-4 flex items-baseline gap-2 font-bold text-stone-900">
            {day}일차
            {startOn && <span className="text-sm font-semibold text-stone-500">{dayLabel(startOn, day)}</span>}
          </h2>
        )}
        {blocks.length === 0 && <p className="text-sm text-stone-500">아직 일정이 없어요.</p>}
        {blocks.map((b, n) => {
          if ("common" in b) return <ViewRows key={n} items={b.common} pick={pick} />;
          const after = blocks[n + 1];
          return (
            <div key={n} className={cx(after && "mb-4")}>
              {b.apart ? <ApartView groups={b.options} pick={pick} /> : <OptionView groups={b.options} pick={pick} />}
              {after && "common" in after && <Rejoin apart={b.apart} groups={b.options} meet={after.common[0]} people={people} />}
            </div>
          );
        })}
      </Card>
    );
  });
  return (
    <>
      {items.some((i) => i.picks.length > 1) && <PickTip />}
      {cards}
    </>
  );
}

function ViewRows({ items, pick, narrow }: { items: PlanItem[]; pick: Pick; narrow?: boolean }) {
  return (
    <ul>
      {items.map((i, n) => (
        <li key={i.id} className={cx("group relative flex pb-4", narrow && "last:pb-1")}>
          {!narrow && <RowLine />}
          <RowBody item={i} pick={pick} narrow={narrow} overlap={overlapOf(items[n - 1], i)} />
        </li>
      ))}
    </ul>
  );
}

function OptionView({ groups, pick }: { groups: PlanGroup[]; pick: Pick }) {
  const [option, setOption] = useState(groups[0].option);
  const shown = groups.find((g) => g.option === option) ?? groups[0];
  return (
    <div>
      <ScrollRow className="mb-4" rowClassName="flex gap-1 rounded-full bg-brand-50 p-1">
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
      </ScrollRow>
      <ViewRows items={shown.items} pick={pick} />
    </div>
  );
}

function ApartView({ groups, pick }: { groups: PlanGroup[]; pick: Pick }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {apartColumns(pick.people, groups).map((c) => (
        <section key={c.option} aria-label={`${c.label} 일정`} className={cx("min-w-0 rounded-2xl p-3", c.tone.box)}>
          <h3 className={cx("mb-2 truncate text-sm font-bold", c.tone.name)}>{c.label}</h3>
          <ViewRows items={groups.find((g) => g.option === c.option)?.items ?? []} pick={pick} narrow />
        </section>
      ))}
    </div>
  );
}
