"use client";

import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { savePlanItems, updatePlan, type PlanResult } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { NoteSheet } from "@/components/note-sheet";
import { DaysPicker } from "@/components/plan-add";
import { PlanDatePicker } from "@/components/plan-calendar";
import { LinkInput, PickInputs, type Linked } from "@/components/plan-link-input";
import { PlanGuide } from "@/components/plan-guide";
import { PlanTextarea } from "@/components/plan-textarea";
import { Button, cx, inputClass } from "@/components/ui";
import { josa } from "@/lib/josa";
import { linkName } from "@/lib/link-label";
import { keepVotes, OPTIONS, PLAN_MAX, addPick, asLink, delayOf, durationLabel, durationOf, followers, insertItem, isApart, moveItem, optionLabel, personOption, planToText, reparsePlan, replaceItem, shiftTime, splitLink, type Plan, type PlanItem, type PlanPerson } from "@/lib/plan";
import { todayKST } from "@/lib/time";

const failText = (reason?: PlanResult["reason"]) =>
  reason === "gone"
    ? "그사이 이 일정표가 지워졌어요."
    : reason === "stale"
      ? "그사이 상대가 같은 일정을 수정했어요. 창을 닫고 바뀐 내용을 확인해 주세요."
      : "저장하지 못했어요. 바꾼 건 그대로 있으니 다시 눌러 주세요.";

const labelClass = "px-1 text-sm font-semibold text-stone-600";
const stepClass = "rounded-xl bg-brand-100 px-3.5 py-2 text-sm font-bold text-brand-600 active:bg-brand-200 disabled:opacity-40";

/** 저장, 실패 안내, "고치다 닫기" 확인을 창마다 똑같이 */
function useSheet(changed: boolean, onClose: () => void) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return {
    pending,
    run: (work: () => Promise<PlanResult>) => {
      setError(null);
      start(async () => {
        const res = await work().catch((): PlanResult => ({ ok: false, reason: "failed" }));
        if (res.ok) onClose();
        else setError(failText(res.reason));
      });
    },
    close: () => {
      if (pending) return;
      if (changed && !armed) setArmed(true);
      else onClose();
    },
    message:
      armed ? (
        <p className="text-xs font-semibold text-danger-600">수정한 내용이 저장되지 않았어요. 버리려면 X를 한 번 더 눌러 주세요.</p>
      ) : error ? (
        <p role="alert" className="text-sm font-semibold text-danger-600">
          {error}
        </p>
      ) : null,
  };
}

function Chips<T extends string | number>({ items, value, onChange }: { items: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <button
          key={i.value}
          type="button"
          aria-pressed={i.value === value}
          onClick={() => onChange(i.value)}
          className={cx("whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition", i.value === value ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-500")}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

/** 일정 하나 넣기·고치기 */
export function PlanItemSheet({
  items,
  days,
  item,
  isNew,
  near,
  people,
  save: send,
  onClose,
}: {
  items: PlanItem[];
  days: number;
  item: PlanItem;
  isNew: boolean;
  near?: string;
  people: PlanPerson[];
  save: (base: PlanItem[], next: PlanItem[]) => Promise<PlanResult>;
  onClose: () => void;
}) {
  // 연 뒤에 상대가 고쳐서 화면이 새로 그려져도, 열 때 본 목록을 기준으로 저장해요
  const [base] = useState(items);
  const [draft, setDraft] = useState(item);
  // 일정의 링크는 메모 안에 저장하지만, 고칠 때는 이름 옆에 따로 보여 줘요
  const [was] = useState(() => splitLink(item.memo));
  const [rawUrl, setUrl] = useState(was.url);
  const url = asLink(rawUrl);
  const [memo, setMemo] = useState(was.text);
  const [cands, setCands] = useState<Linked[]>(() => item.picks.map((p) => ({ name: p, url: item.links[p] ?? "" })));
  const [shift, setShift] = useState(true);
  const set = (p: Partial<PlanItem>) => setDraft((d) => ({ ...d, ...p }));

  const picks: string[] = [];
  const links: Record<string, string> = {};
  // 한 칸에 "가게1 / 가게2"처럼 적어도 나눠요
  for (const c of cands) c.name.split("/").map((p) => p.trim()).filter((p, n) => p || (n === 0 && asLink(c.url))).forEach((text, n) => picks.length < PLAN_MAX.picks && addPick(picks, links, { text, url: n === 0 ? asLink(c.url) : "" }));
  const next: PlanItem = {
    ...draft,
    title: draft.title.trim() || (url && linkName(url)),
    memo: url === was.url && memo === was.text ? item.memo : `${memo.trim()} ${url}`.trim(),
    end: draft.start ? draft.end : null,
    fixed: draft.fixed && !!draft.start,
    picks,
    links,
    picked: draft.picked && picks.includes(draft.picked) ? draft.picked : null,
    votes: keepVotes(draft.votes, picks),
  };
  const changed = JSON.stringify(next) !== JSON.stringify(item);
  const sheet = useSheet(changed, onClose);

  const moved = next.day !== item.day || next.option !== item.option;
  const delay = isNew || moved ? 0 : delayOf(item, next);
  const after = delay ? followers(base, item.id) : [];
  const canShift = after.length > 0;

  // 시작 시간을 옮기면 걸리는 시간은 그대로 두고 끝나는 시간도 같이 옮겨요
  const setStart = (start: string | null) => set({ start, end: start && draft.start && draft.end ? shiftTime(start, durationOf(draft) ?? 0) : draft.end });
  const duration = durationOf(next) ?? 0;
  const setDuration = (min: number) => set({ end: min > 0 ? shiftTime(draft.start, Math.min(min, 1430)) : null });

  const save = () =>
    sheet.run(() => send(base, isNew ? insertItem(base, next, next.option && next.day === item.day ? near : undefined) : replaceItem(base, next, canShift && shift ? delay : 0)));
  const move = (by: -1 | 1) => sheet.run(() => send(base, moveItem(base, item.id, by)));
  const canMove = (by: -1 | 1) => moveItem(base, item.id, by) !== base;

  // 쓰고 있는 안들 + 하나 더. 고를 때마다 다음 안이 이어서 나와요.
  const last = Math.max(0, ...[item, draft, ...base].map((i) => (i.option ? OPTIONS.indexOf(i.option) : -1)));
  const options = OPTIONS.slice(0, last + 2);

  return (
    <NoteSheet title={isNew ? "일정 추가" : "일정 수정"} onClose={sheet.close} closeOnBackdrop={!changed}>
      <label className={labelClass} htmlFor="item-title">
        할 일
      </label>
      <LinkInput
        id="item-title"
        label="할 일"
        value={{ name: draft.title, url: rawUrl }}
        onChange={(v) => {
          set({ title: v.name });
          setUrl(v.url);
        }}
        max={PLAN_MAX.item}
        placeholder="예: 점심, 남산 케이블카"
      />
      <p className={labelClass}>
        시간 <span className="font-normal text-stone-500">(없어도 돼요)</span>
      </p>
      <div className="flex items-center gap-2">
        <input type="time" aria-label="시작 시간" value={draft.start ?? ""} onChange={(e) => setStart(e.target.value || null)} className={cx(inputClass, "min-h-12 px-3")} />
        <span className="text-stone-500">~</span>
        <input type="time" aria-label="끝나는 시간" disabled={!draft.start} value={next.end ?? ""} onChange={(e) => set({ end: e.target.value || null })} className={cx(inputClass, "min-h-12 px-3 disabled:opacity-50")} />
      </div>
      {draft.start && (
        <div className="flex items-center gap-2 rounded-2xl bg-brand-50/60 p-1.5 ring-1 ring-brand-100">
          <button type="button" aria-label="10분 줄이기" disabled={duration === 0} onClick={() => setDuration(duration - 10)} className={stepClass}>
            −10분
          </button>
          <span className="flex-1 text-center text-sm font-bold text-stone-800">{duration ? durationLabel(duration) : "걸리는 시간 안 정함"}</span>
          <button type="button" aria-label="10분 늘리기" onClick={() => setDuration(duration + 10)} className={stepClass}>
            +10분
          </button>
        </div>
      )}
      {canShift && (
        <label className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-stone-800">
              뒤 일정 {after.length}개도 {Math.abs(delay)}분씩 {delay > 0 ? "미루기" : "당기기"}
            </span>
            <span className="block truncate text-xs text-stone-500">
              {after[0].title} {after[0].start} → {shiftTime(after[0].start, delay)}
              {after.length > 1 && " …"}
            </span>
          </span>
          <input type="checkbox" checked={shift} onChange={(e) => setShift(e.target.checked)} className="size-5 shrink-0 accent-brand-500" />
        </label>
      )}
      {draft.start && (
        <label className="flex items-center gap-3 px-1">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-stone-600">시간 고정</span>
            <span className="block text-xs leading-5 text-stone-500">영화 예매처럼, 앞 일정이 밀려도 이 시간은 그대로 둬요</span>
          </span>
          <input type="checkbox" checked={draft.fixed} onChange={(e) => set({ fixed: e.target.checked })} className="size-5 shrink-0 accent-brand-500" />
        </label>
      )}
      <label className={labelClass} htmlFor="item-picks">
        후보 장소
      </label>
      <PickInputs value={cands} onChange={setCands} />
      <label className={labelClass} htmlFor="item-memo">
        메모
      </label>
      <input id="item-memo" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={PLAN_MAX.memo - url.length} placeholder="예약 번호 등" className={inputClass} />
      {days > 1 && (
        <>
          <p className={labelClass}>날</p>
          <Chips items={Array.from({ length: days }, (_, d) => ({ value: d + 1, label: `${d + 1}일차` }))} value={draft.day} onChange={(day) => set({ day })} />
        </>
      )}
      <p className={labelClass}>누가·어느 안 <span className="font-normal text-stone-500">(나눌 때만 골라요)</span></p>
      <Chips items={[{ value: "", label: "함께" }, ...(people.length > 1 ? people.map(personOption) : []), ...options].map((o) => (typeof o === "string" ? { value: o, label: isApart(o) ? `${optionLabel(o, people)}만` : `${o}안` } : o))} value={draft.option ?? ""} onChange={(o) => set({ option: o || null })} />
      {!isNew && !changed && !item.start && (canMove(-1) || canMove(1)) && (
        <div className="flex gap-2">
          {([-1, 1] as const).map((by) => (
            <button
              key={by}
              type="button"
              disabled={sheet.pending || !canMove(by)}
              onClick={() => move(by)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-brand-50/70 py-2.5 text-[13px] font-semibold text-stone-600 disabled:opacity-40"
            >
              {by < 0 ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />} {by < 0 ? "앞으로 옮기기" : "뒤로 옮기기"}
            </button>
          ))}
        </div>
      )}
      {sheet.message}
      <div className="flex items-center justify-between gap-2">
        {isNew ? (
          <span />
        ) : (
          <ConfirmDelete
            disabled={sheet.pending}
            title={`${josa(item.title, "을/를")} 삭제할까요?`}
            desc="이 일정 하나만 지워지고 되돌릴 수 없어요."
            onConfirm={() => sheet.run(() => send(base, base.filter((i) => i.id !== item.id)))}
          />
        )}
        <Button size="sm" disabled={sheet.pending || !next.title || (!isNew && !changed)} onClick={save}>
          {sheet.pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}

/** 전체를 글처럼 고치기 */
export function PlanTextSheet({ plan, days, people, onClose }: { plan: Plan; days: number; people: PlanPerson[]; onClose: () => void }) {
  const [base] = useState(plan.items);
  const [before] = useState(() => planToText(plan.items, days, people));
  // 고치다가 앱이 닫혀도, 그 사이 일정이 안 바뀌었으면 이어서 써요
  const draftKey = `plan-text:${plan.id}`;
  const [text, setText] = useState(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d?.before === before && typeof d.text === "string") return d.text as string;
    } catch {}
    return before;
  });
  const changed = text !== before;
  useEffect(() => {
    try {
      if (changed) localStorage.setItem(draftKey, JSON.stringify({ before, text }));
      else localStorage.removeItem(draftKey);
    } catch {}
  }, [changed, draftKey, before, text]);
  const sheet = useSheet(changed, () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    onClose();
  });
  const [over, setOver] = useState(false);
  const save = () => {
    const next = reparsePlan(text, base, { people });
    setOver(next.over);
    if (!next.over)
      sheet.run(() => savePlanItems(plan.id, base, next.items, next.days));
  };
  return (
    <NoteSheet title="글로 수정" onClose={sheet.close} closeOnBackdrop={!changed}>
      <p className="text-xs leading-5 text-stone-500">
        한 줄이 일정 하나예요. 괄호 안에 / 로 나누면 후보 장소, 그냥 적으면 메모가 돼요. 이름 뒤에 링크를 붙이면 눌러서 열 수 있어요.
        {days > 1 && " “1일차” 줄 아래가 그날 일정이에요."}
      </p>
      <PlanTextarea value={text} onChange={setText} people={people} className="max-h-[50dvh] min-h-40 shrink" />
      {over && <p role="alert" className="text-sm font-semibold text-danger-600">글이 너무 길어요. 일정은 {PLAN_MAX.items}개까지 담을 수 있어요.</p>}
      {sheet.message}
      <div className="flex items-center justify-between">
        <PlanGuide people={people} days={days} startOn={plan.start_on} onPaste={(answer) => setText((now) => (now.trim() ? `${now.trimEnd()}\n\n${answer}` : answer))} />
        <Button size="sm" disabled={sheet.pending || !changed} onClick={save}>
          {sheet.pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}

/** 이름·날짜·기간 */
export function PlanInfoSheet({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const [base] = useState(plan);
  const [title, setTitle] = useState(base.title);
  const [startOn, setStartOn] = useState(base.start_on ?? "");
  const [days, setDays] = useState(base.days);
  const min = Math.max(1, ...plan.items.map((i) => i.day));
  const patch = {
    ...(title.trim() !== base.title && { title: title.trim() }),
    ...(startOn !== (base.start_on ?? "") && { startOn: startOn || null }),
    ...(days !== base.days && { days }),
  };
  const changed = Object.keys(patch).length > 0;
  const sheet = useSheet(changed, onClose);
  return (
    <NoteSheet title="이름과 날짜" onClose={sheet.close} closeOnBackdrop={!changed}>
      <input aria-label="이름" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={PLAN_MAX.title} className={inputClass} />
      <p className={labelClass}>날짜</p>
      <PlanDatePicker
        today={todayKST()}
        value={startOn}
        days={days}
        min={min}
        onChange={(day, n) => {
          setStartOn(day);
          setDays(n);
        }}
        onClear={startOn ? () => setStartOn("") : undefined}
      />
      <p className={labelClass}>기간</p>
      <DaysPicker value={days} min={min} onChange={setDays} />
      {min > 1 && <p className="px-1 text-xs text-stone-500">{min}일차에 일정이 있어서 그보다 짧게는 줄일 수 없어요.</p>}
      {sheet.message}
      <div className="flex justify-end">
        <Button size="sm" disabled={sheet.pending || !changed || !title.trim()} onClick={() => sheet.run(() => updatePlan(plan.id, patch))}>
          {sheet.pending ? "저장 중…" : "저장"}
        </Button>
      </div>
    </NoteSheet>
  );
}
