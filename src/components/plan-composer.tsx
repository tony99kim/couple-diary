"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardPaste, ListPlus, MapPinned, Plus, Split } from "lucide-react";
import { PlanWishes, type PickWish } from "@/components/plan-wishes";
import { cx } from "@/components/ui";
import { PLAN_MAX, appendItems, durationLabel, insertItem, newItemId, parsePlan, shiftTime, type ParsedPlan, type PlanItem } from "@/lib/plan";

const DURATIONS = [30, 60, 120, 180];

type Props = {
  day: number;
  items: PlanItem[];
  wishes: PickWish[];
  commit: (next: PlanItem[], days?: number) => Promise<boolean>;
  onDetail: (option: string | null, start: string | null) => void;
  onDraft?: (day: number, items: PlanItem[]) => void;
  /** 붙여넣은 글에 "12월 24일"처럼 첫날 날짜가 있을 때 */
  onDate?: (first: ParsedPlan["first"]) => void;
};

/** 할 일을 적고 엔터를 누르면 한 줄씩 들어가는 칸. 앞 일정이 끝나는 시간이 다음 시작 시간으로 채워져요. */
export function PlanComposer({ day, items, wishes, commit, onDetail, onDraft, onDate }: Props) {
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string | null | undefined>(undefined); // 직접 고른 시작 시간. undefined면 앞 일정에 이어서
  const [minutes, setMinutes] = useState(60);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const last = items.filter((i) => i.day === day).at(-1);
  const start = picked !== undefined ? picked : last && !last.option ? last.end : null;
  const end = start && minutes ? shiftTime(start, minutes) : null;

  // 적다 만 한 줄도 만들기를 누르면 같이 담기게 알려 줘요
  useEffect(() => {
    onDraft?.(day, read(title, day, start, end).items);
  }, [onDraft, day, title, start, end]);

  const send = async (next: PlanItem[], text: string, days?: number) => {
    if (next.length > PLAN_MAX.items) {
      setError(`일정은 ${PLAN_MAX.items}개까지 담을 수 있어요.`);
      return false;
    }
    setError(null);
    setNotice(null);
    setTitle("");
    setPicked(undefined);
    input.current?.focus();
    // 저장하지 못했으면 적은 글을 돌려놓아요 (그 사이 새로 적고 있으면 그대로 둬요)
    const ok = await commit(next, days);
    if (!ok) setTitle((now) => now || text);
    return ok;
  };
  const add = () => {
    const [item] = read(title, day, start, end).items;
    if (item) send(insertItem(items, item, item.option ? items.findLast((i) => i.day === day && i.option)?.id : undefined), title);
  };
  const paste = async (text: string) => {
    const res = parsePlan(text, { dates: !!onDate });
    if (res.over) return setError(`글이 너무 길어요. 일정은 ${PLAN_MAX.items}개까지 담을 수 있어요.`);
    // "1일차"로 나눈 글이면 그 날에, 아니면 이 칸의 날에
    const list = res.days > 1 ? res.items : res.items.map((i) => ({ ...i, day }));
    if (list.length === 0) return;
    if (res.first) onDate?.(res.first);
    if (await send(appendItems(items, list), title, res.days)) setNotice(`일정 ${list.length}개로 나눴어요. 눌러서 고칠 수 있어요.`);
  };
  /** 복사해 둔 글을 버튼으로 가져와요. 한 줄이면 칸에 채우고, 여러 줄이면 바로 나눠요. */
  const pasteCopied = async () => {
    setError(null);
    setNotice(null);
    let text = "";
    try {
      text = (await navigator.clipboard.readText()).trim();
    } catch {
      return setError("붙여넣기를 허용해 주세요. 할 일 칸을 길게 눌러 붙여넣어도 돼요.");
    }
    if (!text) return setError("복사한 글이 없어요. 일정 글을 먼저 복사해 주세요.");
    if (/\n/.test(text)) return paste(text);
    setTitle(text.slice(0, PLAN_MAX.item + PLAN_MAX.memo));
    input.current?.focus();
  };
  const addWishes = (list: PickWish[]) => {
    let at = start;
    const added = list.map((w): PlanItem => {
      const item: PlanItem = {
        id: newItemId(),
        day,
        option: null,
        start: at,
        end: at && minutes ? shiftTime(at, minutes) : null,
        title: w.title.slice(0, PLAN_MAX.item),
        picks: [],
        picked: null,
        memo: w.url && w.url.length <= PLAN_MAX.memo ? w.url : "",
        fixed: false,
      };
      at = item.end;
      return item;
    });
    setPicking(false);
    send(added.reduce((all, i) => insertItem(all, i), items), title);
  };

  const small = "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-2 text-[13px] font-semibold text-brand-600 active:bg-brand-100";
  return (
    <div className="flex flex-col gap-2.5">
      <form
        className="flex items-center gap-2 rounded-2xl bg-brand-50/60 p-1.5 ring-1 ring-brand-100 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-300"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        {/* 휴대폰의 시간 고르기를 그대로 쓰되, 작은 버튼처럼 보이게 */}
        <span className={cx("relative shrink-0 rounded-xl px-2.5 py-2 text-sm font-bold tabular-nums", start ? "bg-brand-100 text-brand-600" : "bg-stone-100 text-stone-500")}>
          {start ?? "시간"}
          <input
            type="time"
            aria-label={`${day}일차 시작 시간`}
            value={start ?? ""}
            onChange={(e) => setPicked(e.target.value || null)}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {}
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
        <input
          ref={input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (!/\S\s*\n\s*\S/.test(text)) return;
            e.preventDefault();
            paste(text);
          }}
          maxLength={PLAN_MAX.item + PLAN_MAX.memo}
          enterKeyHint="enter"
          autoComplete="off"
          aria-label={`${day}일차 할 일`}
          placeholder="할 일 적고 엔터"
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-stone-800 outline-none placeholder:text-stone-400"
        />
        <button
          type="submit"
          aria-label="넣기"
          disabled={!title.trim()}
          // 눌러도 키보드가 내려가지 않게
          onMouseDown={(e) => e.preventDefault()}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-onbrand transition disabled:opacity-40"
        >
          <Plus className="size-5" />
        </button>
      </form>
      {start && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="걸리는 시간">
          {[...DURATIONS, 0].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === minutes}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setMinutes(m)}
              className={cx("whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-semibold transition", m === minutes ? "bg-brand-500 text-onbrand" : "bg-stone-100 text-stone-500")}
            >
              {m ? durationLabel(m) : "안 정함"}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="px-1 text-sm font-semibold text-brand-600">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="px-1 text-sm font-semibold text-brand-600">
          {notice}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={pasteCopied} className={small}>
          <ClipboardPaste className="size-4" /> 글 붙여넣기
        </button>
        {wishes.length > 0 && (
          <button type="button" onClick={() => setPicking(true)} className={small}>
            <MapPinned className="size-4" /> 위시에서
          </button>
        )}
        {!last?.option && (
          <button type="button" onClick={() => onDetail("A", start)} className={small}>
            <Split className="size-4" /> A안·B안
          </button>
        )}
        <button type="button" onClick={() => onDetail(null, start)} className={small}>
          <ListPlus className="size-4" /> 자세히
        </button>
      </div>
      {picking && <PlanWishes wishes={wishes} used={new Set(items.map((i) => i.title))} onPick={addWishes} onClose={() => setPicking(false)} />}
    </div>
  );
}

/** 한 줄에 "18:00 저녁 (가게1 / 가게2)"처럼 적어도 알아듣고, 시간을 안 적었으면 고른 시간을 써요 */
function read(title: string, day: number, start: string | null, end: string | null): { items: PlanItem[] } {
  if (!title.trim()) return { items: [] };
  const [item] = parsePlan(title).items;
  // "1일차"만 적은 것처럼 일정으로 안 읽히면 적은 그대로 할 일로
  if (!item) return { items: [{ id: newItemId(), day, option: null, start, end, title: title.trim().slice(0, PLAN_MAX.item), picks: [], picked: null, memo: "", fixed: false }] };
  return { items: [{ ...item, day, ...(!item.start && { start, end }) }] };
}
