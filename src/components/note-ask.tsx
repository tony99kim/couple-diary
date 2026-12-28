"use client";

import { useState, useTransition } from "react";
import { askAboutMe } from "@/app/actions";
import { Button } from "@/components/ui";

/** 받은 노트가 없을 때, 상대에게 하루 한 번 가볍게 부탁해요 */
export function NoteAsk({ asked }: { asked: boolean }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(asked);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        size="sm"
        disabled={pending || sent}
        onClick={() => {
          setFailed(false);
          start(async () => {
            const res = await askAboutMe().catch(() => ({ ok: false }));
            if (res.ok) setSent(true);
            else setFailed(true);
          });
        }}
      >
        {sent ? "오늘 부탁했어요 💌" : pending ? "보내는 중…" : "나에 대해 알려줘 💌"}
      </Button>
      <p role="status" className={failed ? "mt-2 text-xs font-semibold text-danger-600" : "mt-2 text-xs text-stone-400"}>
        {failed ? "보내지 못했어요. 다시 눌러 주세요." : sent ? "내일 다시 보낼 수 있어요" : "누르면 상대에게 알림이 가요"}
      </p>
    </>
  );
}
