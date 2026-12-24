"use client";

import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { savePlanItems, votePlan } from "@/app/actions";
import type { DraftRow } from "@/components/plan-composer";
import { PlanDays } from "@/components/plan-days";
import { PlanInfoSheet, PlanTextSheet } from "@/components/plan-sheets";
import { PlanView } from "@/components/plan-view";
import type { PickWish } from "@/components/plan-wishes";
import { Button, cx } from "@/components/ui";
import { PLAN_MAX, dayLabel, daysLabel, insertItem, voteItem, type Plan, type PlanItem, type PlanPerson } from "@/lib/plan";

/** 저장된 일정표. 열면 보기만 하고, "고치기"를 눌러야 적는 칸과 버튼이 나와요. 고칠 때마다 바로 저장하고, 상대 화면에도 바로 보여요. */
export function PlanBoard({ plan, wishes, people, me, children }: { plan: Plan; wishes: PickWish[]; people: PlanPerson[]; me: string; /** 고칠 때만 맨 아래에 보이는 것 (삭제) */ children?: ReactNode }) {
  const [editing, setEditing] = useState(plan.items.length === 0);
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

  /** 후보 고르기. 보는 화면에서도 바로 되고, 상대가 고른 것은 건드리지 않아요. */
  const onPick = (item: PlanItem, place: string) => {
    const voted = voteItem(item, me, place);
    setError(null);
    start(async () => {
      showItems(items.map((i) => (i.id === item.id ? voted : i)));
      const res = await votePlan(plan.id, item.id, voted.votes[me] ?? null).catch(() => null);
      if (!res?.ok) setError(res?.reason === "stale" ? "그사이 상대가 이 후보를 고쳤어요. 바뀐 내용을 보고 다시 골라 주세요." : "고른 곳을 저장하지 못했어요. 다시 눌러 주세요.");
    });
  };

  // 적고 엔터를 안 누른 한 줄도 "다 고쳤어요"를 누르면 같이 담아요
  const typing = useRef(new Map<string, DraftRow>());
  const onDraft = useCallback((key: string, row: DraftRow) => void typing.current.set(key, row), []);
  const [closing, setClosing] = useState(false);
  // 다른 화면에 갔다 오면 다시 보기부터. 적다 만 글이 있으면 그대로 둬요.
  useEffect(() => {
    const rows = typing.current;
    return () => {
      if ([...rows.values()].every((row) => row.items.length === 0)) setEditing(false);
    };
  }, []);
  const finish = async () => {
    const rows = [...typing.current.values()].flatMap((row) => row.items.map((item) => ({ item, near: row.near })));
    if (rows.length > 0) {
      const all = rows.reduce((list, d) => insertItem(list, d.item, d.near), items);
      if (all.length > PLAN_MAX.items) return setError(`일정은 ${PLAN_MAX.items}개까지 담을 수 있어요.`);
      setClosing(true);
      const ok = await commit(all);
      setClosing(false);
      if (!ok) return;
    }
    typing.current.clear();
    setError(null);
    setEditing(false);
    window.scrollTo({ top: 0 });
  };

  // 방금 바꾼 것이 저장되기 전에 창을 열어도 빠지지 않게, 지금 보이는 목록을 넘겨요
  const shown = { ...plan, items };
  const days = Math.max(plan.days, ...items.map((i) => i.day));

  const heading = (
    <>
      <span className="block text-sm font-medium text-brand-500">
        {days > 1 ? "✈️" : "💕"} {daysLabel(days)}
        {plan.start_on ? ` · ${dayLabel(plan.start_on)}` : editing && " · 날짜 정하기"}
      </span>
      <span className="block break-words text-[26px] font-extrabold leading-tight tracking-tight text-stone-900">
        {plan.title} {editing && <Pencil className="inline size-4 text-stone-400" />}
      </span>
    </>
  );

  return (
    <>
      <header className="flex items-start gap-3">
        {editing ? (
          <button type="button" onClick={() => setOpen("info")} className="min-w-0 flex-1 text-left" aria-label="이름과 날짜 고치기">
            {heading}
          </button>
        ) : (
          <div className="min-w-0 flex-1">{heading}</div>
        )}
        <button
          type="button"
          disabled={closing}
          onClick={() => (editing ? finish() : setEditing(true))}
          className={cx("mt-1 shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60", editing ? "bg-brand-500 text-onbrand" : "bg-brand-100 text-brand-600")}
        >
          {editing ? "완료" : "고치기"}
        </button>
      </header>

      {!editing && plan.wish_id && (
        <Link href={`/wish/${plan.wish_id}`} className="-mt-2 self-start text-sm font-semibold text-stone-500">
          📍 위시에서 보기
        </Link>
      )}
      {error && (
        <p role="alert" className="px-1 text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}

      {editing ? (
        <>
          <PlanDays
            card
            items={items}
            days={days}
            startOn={plan.start_on}
            wishes={wishes}
            people={people}
            me={me}
            onPick={onPick}
            commit={commit}
            save={(base, next) => savePlanItems(plan.id, base, next)}
            onDraft={onDraft}
          />
          <Button disabled={closing} onClick={finish}>
            {closing ? "저장하는 중…" : "다 고쳤어요"}
          </Button>
          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={() => setOpen("text")} className="px-4 py-2 text-sm font-semibold text-brand-600">
              글로 고치기
            </button>
            {children}
          </div>
        </>
      ) : (
        <PlanView items={items} days={days} startOn={plan.start_on} pick={{ me, people, onPick }} />
      )}

      {open === "text" && <PlanTextSheet plan={shown} days={days} people={people} onClose={() => setOpen(null)} />}
      {open === "info" && <PlanInfoSheet plan={shown} onClose={() => setOpen(null)} />}
    </>
  );
}
