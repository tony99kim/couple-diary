"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { savePrayer } from "@/app/actions";
import { inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

/** 오늘의 기도: 보내고 나면 보낸 문장으로 보여 주고, "고치기"를 눌러야 다시 입력칸이 나와요. */
export function PrayerBox({ content, placeholder }: { content: string | null; placeholder: string }) {
  const [editing, setEditing] = useState(false);

  if (content && !editing) {
    return (
      <div className="flex items-start gap-2 rounded-2xl bg-stone-50 px-4 py-3">
        <p className="min-w-0 flex-1 whitespace-pre-wrap text-[15px] leading-6 text-stone-800">{content}</p>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-stone-400 active:bg-stone-100"
        >
          <Pencil className="size-3" /> 고치기
        </button>
      </div>
    );
  }

  return (
    <form
      action={async (fd) => {
        await savePrayer(fd);
        setEditing(false);
      }}
      className="flex items-center gap-2"
    >
      <input name="content" defaultValue={content ?? ""} placeholder={placeholder} className={inputClass} required autoFocus={editing} />
      <SubmitButton size="md" className="px-4" pendingText="보내는 중">
        {content ? "수정" : "보내기"}
      </SubmitButton>
    </form>
  );
}
