"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { savePlanItems } from "@/app/actions";
import { PlanDays } from "@/components/plan-days";
import { PlanInfoSheet, PlanTextSheet } from "@/components/plan-sheets";
import type { PickWish } from "@/components/plan-wishes";
import { dayLabel, daysLabel, type Plan, type PlanItem, type PlanPerson } from "@/lib/plan";

/** 저장된 일정표. 고칠 때마다 바로 저장하고, 상대 화면에도 바로 보여요. */
export function PlanBoard({ plan, wishes, people }: { plan: Plan; wishes: PickWish[]; people: PlanPerson[] }) {
  const [open, setOpen] = useState<"text" | "info" | null>(null);
  const [items, showItems] = useOptimistic(plan.items);
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const commit = (next: PlanItem[], days?: number) =>
    new Promise<boolean>((done) => {
      setError(null);
      start(async () => {
        showItems(next);
        const res = await savePlanItems(plan.id, items, next, days).catch(() => null);
        if (!res?.ok) setError(res?.reason === "stale" ? "그사이 상대가 같은 일정을 고쳤어요. 바뀐 내용을 보고 다시 해 주세요." : "저장하지 못했어요. 다시 해 주세요.");
        done(!!res?.ok);
      });
    });

  // 방금 바꾼 것이 저장되기 전에 창을 열어도 빠지지 않게, 지금 보이는 목록을 넘겨요
  const shown = { ...plan, items };
  const days = Math.max(plan.days, ...items.map((i) => i.day));

  return (
    <>
      <header className="flex items-start gap-3">
        <button type="button" onClick={() => setOpen("info")} className="min-w-0 flex-1 text-left" aria-label="이름과 날짜 고치기">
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
          onClick={() => setOpen("text")}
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

      <PlanDays card items={items} days={days} startOn={plan.start_on} wishes={wishes} people={people} commit={commit} save={(base, next) => savePlanItems(plan.id, base, next)} />

      {open === "text" && <PlanTextSheet plan={shown} days={days} people={people} onClose={() => setOpen(null)} />}
      {open === "info" && <PlanInfoSheet plan={shown} onClose={() => setOpen(null)} />}
    </>
  );
}
