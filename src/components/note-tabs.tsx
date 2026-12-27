"use client";

import { useState, type ComponentProps } from "react";
import { NoteBook } from "@/components/note-book";
import { NoteSelf } from "@/components/note-self";
import { Empty, PageHeader, cx } from "@/components/ui";
import type { KindItem, SelfNote } from "@/lib/notes";

type Props = {
  /** 못 불러왔으면 null */
  book: ComponentProps<typeof NoteBook> | null;
  mine: SelfNote[] | null;
  kinds: KindItem[];
  userId: string;
  partnerId: string | null;
  partnerName: string;
  myName: string;
};

const failed = <Empty emoji="🌙" title="노트를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />;

/** 노트의 두 칸. 이름은 각자 정한 별명이에요. 두 칸에 같은 분류가 있어서 서로 같은 걸 채워요. */
export function NoteTabs({ book, mine, kinds, userId, partnerId, partnerName, myName }: Props) {
  const [tab, setTab] = useState<"you" | "me">("you");
  const you = tab === "you";
  return (
    <>
      <PageHeader subtitle={you ? (partnerId ? "둘이 같이 채우는" : "🔒 나만 보는") : "내가 알려주는 나"} title={you ? `${partnerName} 노트` : `${myName} 노트`} />
      <div className="grid grid-cols-2 gap-1 rounded-full bg-white/80 p-1 ring-1 ring-brand-100">
        {(["you", "me"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={cx("min-w-0 truncate rounded-full px-3 py-2.5 text-[15px] font-bold transition", tab === t ? "bg-ink text-onink" : "text-stone-500")}
          >
            {t === "you" ? partnerName : myName}
          </button>
        ))}
      </div>
      {you ? (
        book ? (
          <NoteBook {...book} />
        ) : (
          failed
        )
      ) : mine ? (
        <NoteSelf notes={mine} kinds={kinds} userId={userId} partnerId={partnerId} partnerName={partnerName} />
      ) : (
        failed
      )}
    </>
  );
}
