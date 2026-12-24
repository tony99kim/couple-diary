"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ClipboardPaste, ListPlus, MapPinned, Plus, Split } from "lucide-react";
import { canFindName, findName } from "@/components/plan-link-input";
import { PlanWishes, type PickWish } from "@/components/plan-wishes";
import { cx } from "@/components/ui";
import { PLAN_MAX, appendItems, durationLabel, foldShared, insertItem, isApart, latestEnd, newItemId, optionRuns, parsePlan, shiftTime, splitLink, type ParsedPlan, type PlanItem, type PlanPerson } from "@/lib/plan";

const MAX = PLAN_MAX.item + PLAN_MAX.memo;
const DURATIONS = [30, 60, 90, 120, 180, 240];
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center", behavior: "smooth" });

/** 갈린 안이나 따로 보내는 사람의 일정에 바로 이어 넣을 때 */
export type Into = {
  option: string;
  label: string;
  items: PlanItem[];
  /** 이 묶음에 이미 있는 일정. 그 옆에 넣어요. */
  near?: string;
  /** 아직 일정이 없으면 이 시간부터 */
  start: string | null;
};
export type DraftRow = { items: PlanItem[]; near?: string };

type Props = {
  /** 적는 칸마다 다른 이름 */
  slot: string;
  day: number;
  items: PlanItem[];
  wishes: PickWish[];
  people: PlanPerson[];
  into?: Into;
  /** 적는 칸은 화면에 하나만 펼쳐요. 접혀 있어도 적던 글은 남아 있어요. */
  open: boolean;
  /** 눌러서 펼쳤으면 바로 적을 수 있게 커서를 둬요 */
  focus?: boolean;
  onOpen: () => void;
  onClose: () => void;
  commit: (next: PlanItem[], days?: number) => Promise<boolean>;
  onDetail: (start: string | null) => void;
  /** 여기서부터 나누기 */
  onSplit?: (apart: boolean) => void;
  /** 아직 넣지 않고 적는 중인 한 줄. key는 칸마다 달라요. */
  onDraft?: (key: string, row: DraftRow) => void;
  /** 붙여넣은 글에 "12월 24일"처럼 첫날 날짜가 있을 때 */
  onDate?: (first: ParsedPlan["first"]) => void;
};

/** 할 일을 적고 엔터를 누르면 한 줄씩 들어가는 칸. 앞 일정이 끝나는 시간이 다음 시작 시간으로 채워져요. */
export function PlanComposer({ slot, day, items, wishes, people, into, open, focus, onOpen, onClose, commit, onDetail, onSplit, onDraft, onDate }: Props) {
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string | null | undefined>(undefined); // 직접 고른 시작 시간. undefined면 앞 일정에 이어서
  const [minutes, setMinutes] = useState(60);
  const [picking, setPicking] = useState(false);
  const [splitting, setSplitting] = useState(false);
  // 처음에는 어떻게 넣을 수 있는지 다 보여 주고, 하나라도 있으면 접어 둬요
  const [more, setMore] = useState(!into && items.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const today = items.filter((i) => i.day === day);
  const last = (into?.items ?? today).at(-1);
  // 나뉜 일정 뒤에는 가장 늦게 끝나는 시간부터 다시 함께
  const follow = into || !last?.option ? last?.end : latestEnd(optionRuns(today).at(-1) ?? []);
  const start = picked !== undefined ? picked : (into && !last ? into.start : follow) ?? null;
  const end = start && minutes ? shiftTime(start, minutes) : null;

  // 적다 만 한 줄도 만들기를 누르면 같이 담기게 알려 줘요
  const [option, near] = [into?.option, into?.near];
  useEffect(() => {
    onDraft?.(slot, { items: read(title, day, start, end, people, option), near });
    return () => onDraft?.(slot, { items: [] });
  }, [onDraft, slot, day, title, start, end, people, option, near]);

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
    const [item] = read(title, day, start, end, people, option);
    const beside = near ?? (item?.option ? today.findLast((i) => i.option && isApart(i.option) === isApart(item.option))?.id : undefined);
    if (item) send(insertItem(items, item, beside), title);
  };
  // 네이버 지도 링크만 넣으면 가게 이름을 찾아 앞에 붙여요. 그 사이 고쳤으면 그대로 둬요.
  const link = splitLink(title);
  const only = link.url && !link.text ? link.url : "";
  const [found, setFound] = useState<string | null>(null); // 이름을 찾아본 링크
  const finding = canFindName(only) && found !== only;
  useEffect(() => {
    if (!canFindName(only)) return;
    let live = true;
    findName(only).then((name) => {
      if (!live) return;
      setFound(only);
      if (name) setTitle(`${name} ${only}`);
    });
    return () => void (live = false);
  }, [only]);
  const paste = async (raw: string) => {
    const text = foldShared(raw).trim();
    // 지도 앱에서 공유한 글은 여러 줄이어도 한 곳이에요
    if (text && !/\n/.test(text)) return setTitle((now) => `${now} ${text}`.trim().slice(0, MAX));
    const res = parsePlan(text, { dates: !!onDate && !into, people });
    if (res.over) return setError(`글이 너무 길어요. 일정은 ${PLAN_MAX.items}개까지 담을 수 있어요.`);
    // "1일차"로 나눈 글이면 그 날에, 아니면 이 칸의 날에
    const list = res.days > 1 && !into ? res.items : res.items.map((i) => ({ ...i, day, ...(into && { option: into.option }) }));
    if (list.length === 0) return;
    if (res.first) onDate?.(res.first);
    if (await send(into ? addInto(list) : appendItems(items, list), title, into ? undefined : res.days)) setNotice(`일정 ${list.length}개로 나눴어요. 눌러서 수정할 수 있어요.`);
  };
  /** 여러 개를 이 안(사람)의 일정으로 */
  const addInto = (list: PlanItem[]) => list.reduce((all, i, n) => insertItem(all, i, near ?? (n > 0 ? list[0].id : undefined)), items);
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
    setTitle(text.slice(0, MAX));
    input.current?.focus();
  };
  const addWishes = (list: PickWish[]) => {
    let at = start;
    const added = list.map((w): PlanItem => {
      const item: PlanItem = {
        id: newItemId(),
        day,
        option: into?.option ?? null,
        start: at,
        end: at && minutes ? shiftTime(at, minutes) : null,
        title: w.title.slice(0, PLAN_MAX.item),
        picks: [],
        picked: null,
        votes: {},
        links: {},
        memo: w.url && w.url.length <= PLAN_MAX.memo ? w.url : "",
        fixed: false,
      };
      at = item.end;
      return item;
    });
    setPicking(false);
    send(into ? addInto(added) : added.reduce((all, i) => insertItem(all, i), items), title);
  };

  if (!open) {
    const kept = title.trim();
    // 안이나 사람의 칸은 이름 옆 버튼으로 펼쳐서, 적던 글이 있을 때만 보여요
    if (into && !kept) return null;
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cx("flex w-full items-center gap-1.5 rounded-2xl px-3.5 py-3 text-left text-sm font-semibold text-brand-600 ring-1 ring-brand-200 active:bg-brand-50", !kept && "justify-center")}
      >
        {kept ? (
          <span className="min-w-0 truncate">
            {into && `${into.label} `}적던 일정: <span className="text-stone-600">{kept}</span>
          </span>
        ) : (
          <>
            <Plus className="size-4" /> {last?.option ? "다시 함께 할 일 추가" : "일정 추가"}
          </>
        )}
      </button>
    );
  }

  const chip = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-semibold";
  const small = cx(chip, "bg-brand-50 text-brand-600 active:bg-brand-100");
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
            aria-label={into ? `${into.label} 시작 시간` : `${day}일차 시작 시간`}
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
          onChange={(e) => setTitle(/\[(네이버|카카오)/.test(e.target.value) ? foldShared(e.target.value) : e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (!/\S\s*\n\s*\S/.test(text)) return;
            e.preventDefault();
            paste(text);
          }}
          maxLength={MAX}
          enterKeyHint="enter"
          autoComplete="off"
          aria-label={into ? `${into.label} 할 일` : `${day}일차 할 일`}
          autoFocus={focus}
          placeholder={into ? `${into.label} 할 일 적고 엔터` : last?.option ? "다시 함께 할 일 적고 엔터" : "할 일 적고 엔터"}
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-stone-800 outline-none placeholder:text-stone-400"
        />
        <button
          type="submit"
          aria-label="넣기"
          disabled={!title.trim() || finding}
          // 눌러도 키보드가 내려가지 않게
          onMouseDown={(e) => e.preventDefault()}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-onbrand transition disabled:opacity-40"
        >
          <Plus className="size-5" />
        </button>
      </form>
      {only && (
        <p role="status" className="px-1 text-[13px] leading-5 text-stone-500">
          {finding ? "가게 이름 찾는 중…" : "링크 앞에 이름을 적으면 이름으로 보여요. 그대로 넣어도 돼요."}
        </p>
      )}
      {error && (
        <p role="alert" className="px-1 text-sm font-semibold text-danger-600">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="px-1 text-sm font-semibold text-brand-600">
          {notice}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {start && (
          <span className={cx(chip, "relative bg-stone-100 text-stone-600")}>
            {minutes ? `${durationLabel(minutes)} 동안` : "끝 시간 없음"} <ChevronDown className="size-3.5" />
            <select aria-label="걸리는 시간" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="absolute inset-0 size-full cursor-pointer opacity-0">
              {[...DURATIONS, 0].map((m) => (
                <option key={m} value={m}>
                  {m ? durationLabel(m) : "안 정함"}
                </option>
              ))}
            </select>
          </span>
        )}
        {onSplit && !last?.option && (
          <button type="button" aria-expanded={splitting} onClick={() => (people.length > 1 ? setSplitting(!splitting) : onSplit(false))} className={small}>
            <Split className="size-4" /> 나누기
          </button>
        )}
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={small}>
          더보기 <ChevronDown className={cx("size-3.5 transition", more && "rotate-180")} />
        </button>
        <button type="button" onClick={onClose} className="ml-auto px-1.5 py-2 text-[13px] font-semibold text-stone-500">
          닫기
        </button>
      </div>
      {more && (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={pasteCopied} className={small}>
            <ClipboardPaste className="size-4" /> 글 붙여넣기
          </button>
          {wishes.length > 0 && (
            <button type="button" onClick={() => setPicking(true)} className={small}>
              <MapPinned className="size-4" /> 위시에서
            </button>
          )}
          <button type="button" onClick={() => onDetail(start)} className={small}>
            <ListPlus className="size-4" /> 자세히
          </button>
        </div>
      )}
      {onSplit && splitting && !last?.option && (
        // 아래 메뉴에 가려지지 않게 화면 가운데로
        <div ref={reveal} className="grid grid-cols-2 gap-2">
          {[
            { apart: false, title: "둘 중 고르기", hint: "A안·B안을 두고 비교해요" },
            { apart: true, title: "따로 보내기", hint: "각자 하다가 다시 만나요" },
          ].map((c) => (
            <button key={c.title} type="button" onClick={() => onSplit(c.apart)} className="rounded-2xl bg-white p-3 text-left ring-1 ring-brand-200 active:bg-brand-50">
              <span className="block text-sm font-bold text-stone-800">{c.title}</span>
              <span className="block text-xs leading-5 text-stone-500">{c.hint}</span>
            </button>
          ))}
        </div>
      )}
      {picking && <PlanWishes wishes={wishes} used={new Set(items.map((i) => i.title))} onPick={addWishes} onClose={() => setPicking(false)} />}
    </div>
  );
}

/** 한 줄에 "18:00 저녁 (가게1 / 가게2)"처럼 적어도 알아듣고, 시간을 안 적었으면 고른 시간을 써요 */
function read(title: string, day: number, start: string | null, end: string | null, people: PlanPerson[], option?: string): PlanItem[] {
  if (!title.trim()) return [];
  const [item] = parsePlan(title, { people }).items;
  // "1일차"만 적은 것처럼 일정으로 안 읽히면 적은 그대로 할 일로
  if (!item) return [{ id: newItemId(), day, option: option ?? null, start, end, title: title.trim().slice(0, PLAN_MAX.item), picks: [], picked: null, votes: {}, links: {}, memo: "", fixed: false }];
  return [{ ...item, day, ...(option && { option }), ...(!item.start && { start, end }) }];
}
