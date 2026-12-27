"use client";

import { useState, type ComponentProps } from "react";
import { NoteBook } from "@/components/note-book";
import { NoteReceived } from "@/components/note-received";
import { NoteSelf } from "@/components/note-self";
import { Empty, PageHeader, cx } from "@/components/ui";
import { josa } from "@/lib/josa";
import type { SelfNote } from "@/lib/notes";

type Props = {
  /** 못 불러왔으면 null */
  book: ComponentProps<typeof NoteBook> | null;
  self: { mine: SelfNote[]; received: SelfNote[] } | null;
  userId: string;
  partnerId: string | null;
  partnerName: string;
  myName: string;
};

const failed = <Empty emoji="🌙" title="노트를 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />;

export function NoteTitle({ children, note }: { children: string; note: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 pt-1">
      <h2 className="text-[15px] font-bold text-stone-800">{children}</h2>
      <span className="shrink-0 text-xs font-semibold text-stone-400">{note}</span>
    </div>
  );
}

/** 노트의 두 칸. 이름은 각자 정한 별명이에요. you: 상대가 알려준 것과 내가 적은 상대, me: 내가 적은 나 */
export function NoteTabs({ book, self, userId, partnerId, partnerName, myName }: Props) {
  const [tab, setTab] = useState<"you" | "me">("you");
  const you = tab === "you";
  return (
    <>
      <PageHeader subtitle={you ? "내가 알아가는" : "내가 적는 나"} title={you ? `${partnerName} 노트` : `${myName} 노트`} />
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
        <>
          {partnerId && self && (
            <>
              <NoteTitle note="둘이 같이 봐요">{`💌 ${josa(partnerName, "이/가")} 알려준 것`}</NoteTitle>
              <NoteReceived notes={self.received} partnerName={partnerName} />
            </>
          )}
          <NoteTitle note="🔒 나만 봐요">{`내가 적은 ${partnerName}`}</NoteTitle>
          {book ? <NoteBook {...book} /> : failed}
        </>
      ) : self ? (
        <NoteSelf notes={self.mine} userId={userId} partnerId={partnerId} partnerName={partnerName} myName={myName} />
      ) : (
        failed
      )}
    </>
  );
}
