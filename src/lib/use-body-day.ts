import { useOptimistic, useState, useTransition } from "react";
import { saveBody } from "@/app/cycle-actions";
import type { BodyDay, BodyPatch } from "@/lib/body";

/**
 * 하루 컨디션. 누르자마자 바뀌어 보이고, 저장에 실패하면 되돌리고 알려 줘요.
 * onSaved: 화면이 스스로 불러온 값(홈)이면 저장한 것을 그 값에도 더해 주세요. 서버가 준 값이면 저장 뒤 화면이 새로 그려져서 필요 없어요.
 */
export function useBodyDay(saved: BodyDay, onSaved?: (patch: BodyPatch) => void) {
  const [day, add] = useOptimistic(saved, (d: BodyDay, patch: BodyPatch): BodyDay => ({ ...d, ...patch }));
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const change = (patch: BodyPatch) =>
    start(async () => {
      add(patch);
      const r = await saveBody(saved.day, patch).catch(() => ({ ok: false }));
      start(() => {
        setError(!r.ok);
        if (r.ok) onSaved?.(patch);
      });
    });
  return { day, change, error, pending };
}
