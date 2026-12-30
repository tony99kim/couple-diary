"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Pin } from "lucide-react";
import { addDotLines, showNotes } from "@/app/actions";
import { shownTint } from "@/components/note-list";
import { NoteSheet } from "@/components/note-sheet";
import { Button, Card, cx } from "@/components/ui";
import { dotText } from "@/lib/dot";
import { isSayingKind, pullLinks, type KindItem, type PartnerNote } from "@/lib/notes";

type Props = {
  /** 지금 보고 있는 분류와 그 노트 전부. 고르기 전에 다 보이게 줄이지 않아요 */
  groups: (KindItem & { list: PartnerNote[] })[];
  /** 다른 분류에서 고른 것까지 셀 수 있게 전체 노트 */
  notes: PartnerNote[];
  kinds: KindItem[];
  partnerName: string;
  /** 캐릭터가 이미 말하는 유행어. 캐릭터가 없으면 null */
  spoken: string[] | null;
  /** 꾹 눌러서 켰을 때 그 노트. 골라 둔 채로 시작해요 */
  first: string | null;
  onStop: () => void;
  onDone: (message: string) => void;
};

/** 여러 개를 골라 한꺼번에 보여주거나 나만 보기로 돌려요 */
export function NotePick({ groups, notes, kinds, partnerName, spoken, first, onStop, onDone }: Props) {
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set(first ? [first] : []));
  // 고르는 화면은 접힌 노트까지 다 펼쳐서 길이가 달라져요. 꾹 누른 노트를 화면 가운데로 다시 데려와요
  const firstItem = useRef<HTMLLIElement>(null);
  useEffect(() => {
    void firstItem.current?.scrollIntoView({ block: "center" });
  }, []);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const set = (list: PartnerNote[], on: boolean) => {
    setError(null);
    setIds((prev) => {
      const next = new Set(prev);
      for (const n of list) if (on) next.add(n.id);
      else next.delete(n.id);
      return next;
    });
  };
  const picked = notes.filter((n) => ids.has(n.id));
  const toShow = picked.filter((n) => !n.shown);
  const toHide = picked.filter((n) => n.shown);

  const apply = (list: PartnerNote[], show: boolean) => {
    setError(null);
    start(async () => {
      const res = await showNotes(list.map((n) => n.id), show).catch(() => ({ ok: false }));
      if (res.ok) onDone(show ? `${list.length}개를 ${partnerName}에게 보여줬어요` : `${list.length}개를 나만 보기로 돌렸어요`);
      else setError("바꾸지 못했어요. 고른 건 그대로 있으니 다시 눌러 주세요.");
    });
  };
  // 캐릭터에게 보낼 수 있는 짧은 글. 이미 말하는 건 빼요
  const toSay = spoken ? picked.filter((n) => isSayingKind(kinds.find((k) => k.key === n.kind))).flatMap((n) => dotText(n.content) ?? []).filter((t) => !spoken.includes(t)) : [];
  const say = () => {
    setError(null);
    start(async () => {
      const res = await addDotLines(toSay, "both").catch(() => null);
      if (!res) setError("보내지 못했어요. 고른 건 그대로 있으니 다시 눌러 주세요.");
      else if (res.full) setError("캐릭터 유행어 자리가 모자라요. ‘캐릭터 꾸미기’에서 안 쓰는 유행어를 먼저 지워 주세요.");
      else onDone(`${toSay.length}개를 캐릭터에게 보냈어요`);
    });
  };
  const alert = error && (
    <p role="alert" className="text-center text-xs font-semibold text-danger-600">
      {error}
    </p>
  );

  return (
    <>
      <Card className="!py-1.5">
        {groups.length === 0 && <p className="py-6 text-center text-sm text-stone-400">이 분류에는 아직 노트가 없어요</p>}
        {/* 밀다가 고른 것이 사라지지 않게 */}
        <div data-no-turn className="flex flex-col divide-y divide-brand-100/60">
          {groups.map(({ key, label, emoji, form, list }) => {
            // 아직 안 보여준 게 있으면 그것만 골라요. 다 보여준 분류에서는 한꺼번에 감출 수 있게 모두 골라요
            const hidden = list.filter((n) => !n.shown);
            const target = hidden.length > 0 ? hidden : list;
            const all = target.every((n) => ids.has(n.id));
            const action = all ? "고른 것 풀기" : hidden.length > 0 && hidden.length < list.length ? `안 보여준 ${hidden.length}개 고르기` : "모두 고르기";
            return (
              <section key={key} aria-label={label} className="flex flex-col gap-2.5 py-4">
                <div className="flex items-center gap-1.5 text-sm font-bold text-stone-700">
                  <span aria-hidden>{emoji}</span>
                  <span className="min-w-0 truncate">{label}</span>
                  <span className="font-semibold text-stone-400">{list.length}</span>
                  <button type="button" aria-label={`${label} ${action}`} onClick={() => set(all ? list : target, !all)} className="-my-2 ml-auto shrink-0 py-2 pl-3 text-xs font-semibold text-brand-600">
                    {action}
                  </button>
                </div>
                <ul className={cx("flex gap-1.5", form === "pill" ? "flex-wrap" : "flex-col")}>
                  {list.map((n) => {
                    const on = ids.has(n.id);
                    return (
                      <li key={n.id} ref={n.id === first ? firstItem : undefined} className="min-w-0 max-w-full">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          onClick={() => set([n], !on)}
                          className={cx(
                            "flex max-w-full items-center gap-2 text-left text-[15px] leading-6 text-stone-800",
                            shownTint(n.shown),
                            form === "pill" ? "rounded-full px-3.5 py-1.5" : "w-full rounded-2xl px-3 py-2",
                            on && "!ring-2 !ring-brand-500 ring-inset",
                          )}
                        >
                          <span aria-hidden className={cx("flex size-[18px] shrink-0 items-center justify-center rounded-[5px]", on ? "bg-brand-500 text-onbrand" : "bg-white ring-[1.5px] ring-inset ring-stone-300")}>
                            {on && <Check className="size-3" strokeWidth={3} />}
                          </span>
                          {n.pinned && <Pin aria-label="고정함" className="size-3.5 shrink-0 text-brand-500" />}
                          <NoteText note={n} />
                          {/* 상대의 답(⭕❌)은 고르는 표시와 헷갈려서 여기서는 숨겨요 */}
                          <span role="img" aria-label={n.shown ? "보여준 글" : "나만 보는 글"} className="shrink-0 text-xs">
                            {n.shown ? "💌" : "🔒"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </Card>

      {/* 하단 메뉴 바로 위 */}
      <div className="fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.25rem)] z-20 mx-auto max-w-md px-5 md:max-w-2xl md:px-8">
        <div className="flex flex-col gap-2 rounded-3xl bg-white p-2 shadow-soft ring-1 ring-brand-100">
          <div className="flex items-center justify-between pl-3 pr-1 text-sm">
            <span role="status" className="font-semibold text-stone-600">{picked.length > 0 ? `${picked.length}개 골랐어요` : "노트를 눌러 골라 주세요"}</span>
            <button type="button" onClick={onStop} className="px-2 py-1 text-xs font-semibold text-brand-600">
              그만 고르기
            </button>
          </div>
          {!asking && alert}
          {toSay.length > 0 && (
            <div className="flex flex-col gap-1">
              <Button variant="soft" size="sm" disabled={pending} onClick={say}>
                💬 캐릭터 유행어로 보내기 {toSay.length}
              </Button>
              <p className="text-center text-xs text-stone-500">홈에서 캐릭터가 말해서 둘 다 보여요</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" size="sm" disabled={pending || toHide.length === 0} onClick={() => apply(toHide, false)}>
              🔒 나만 보기 {toHide.length > 0 && toHide.length}
            </Button>
            <Button
              size="sm"
              disabled={pending || toShow.length === 0}
              onClick={() => {
                setError(null);
                setAsking(true);
              }}
            >
              💌 보여주기 {toShow.length > 0 && toShow.length}
            </Button>
          </div>
        </div>
      </div>

      {asking && toShow.length > 0 && (
        <NoteSheet title={`${toShow.length}개를 보여줄까요?`} onClose={() => !pending && setAsking(false)}>
          <p className="text-sm leading-6 text-stone-500">아래 글을 {partnerName}도 볼 수 있게 돼요. 알림은 한 번만 가고, 알림에 내용은 나오지 않아요.</p>
          <ul className="flex max-h-[40dvh] flex-col divide-y divide-brand-100/60 overflow-y-auto overscroll-contain rounded-2xl bg-brand-50/70 px-3.5">
            {toShow.map((n) => (
              <li key={n.id} className="flex shrink-0 items-center gap-2 py-2.5 text-[15px] leading-6 text-stone-800">
                <span aria-hidden>{kinds.find((k) => k.key === n.kind)?.emoji}</span>
                <NoteText note={n} />
              </li>
            ))}
          </ul>
          {alert}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" disabled={pending} onClick={() => setAsking(false)}>
              더 고르기
            </Button>
            <Button disabled={pending} onClick={() => apply(toShow, true)}>
              {pending ? "보여주는 중…" : `${toShow.length}개 보여주기`}
            </Button>
          </div>
        </NoteSheet>
      )}
    </>
  );
}

function NoteText({ note: n }: { note: PartnerNote }) {
  return (
    <span className="min-w-0 flex-1 truncate">
      {n.label && <span className="font-semibold text-stone-500">{n.label} </span>}
      {pullLinks(n.content).text || "링크"}
    </span>
  );
}
