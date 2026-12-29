"use client";

import { useEffect, useState } from "react";
import { Lock, Users } from "lucide-react";
import { Badge, Card, Loading, cx } from "@/components/ui";
import { getArriving, setArriving, type DiaryPeek } from "@/lib/sibling-move";

/** 일기 맨 위: 누가 언제 썼는지 */
export function DiaryHead({ name, mine, date, isPrivate }: Pick<DiaryPeek, "name" | "mine" | "date" | "isPrivate">) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <span className={cx("flex size-9 items-center justify-center rounded-full text-sm font-bold", mine ? "bg-stone-100 text-stone-500" : "bg-brand-100 text-brand-600")}>
        {name.slice(0, 1)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-stone-700">{name}</p>
        <p className="text-xs text-stone-400">{date}</p>
      </div>
      {isPrivate ? (
        <Badge tone="stone">
          <Lock className="size-3" /> 나만 보기
        </Badge>
      ) : (
        <Badge>
          <Users className="size-3" /> 함께 보기
        </Badge>
      )}
    </div>
  );
}

/** 넘기는 동안 옆에 보이는 일기. 진짜 일기(diary/[id]/page.tsx)와 자리가 똑같아야 넘어간 뒤 흔들리지 않아요. */
export function DiaryPeekCard({ peek }: { peek: DiaryPeek }) {
  return (
    <Card className="p-6">
      <DiaryHead {...peek} />
      {peek.title && <p className="mb-2 text-xl font-extrabold text-stone-900">{peek.title}</p>}
      <p className="whitespace-pre-wrap text-[16px] leading-7 text-stone-700">{peek.text}</p>
    </Card>
  );
}

/** 일기를 불러오는 동안. 옆으로 넘어온 거면 보이던 미리 보기를 그대로 둬요. */
export function DiaryLoading() {
  const [peek] = useState(getArriving);
  useEffect(() => setArriving(null), []);
  return peek ? <DiaryPeekCard peek={peek} /> : <Loading />;
}
