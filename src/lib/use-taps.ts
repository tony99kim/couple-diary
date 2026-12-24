import { useRef, useState } from "react";
import { TAP_BATCH_MAX } from "@/lib/mood";


type Counts = Record<string, number>;

/**
 * 몇 번이든 이어 누르는 버튼(콕, 반응)의 횟수.
 * 누르는 즉시 화면 숫자가 오르고, 보내는 동안 더 누른 것은 모아서 한 번에 보내요.
 * 화면 숫자 = 서버가 알려 준 횟수 + 아직 확인 안 된 횟수라서, 손을 뗀 뒤 뒤늦게 오르거나 내려가지 않아요.
 */
export function useTaps(server: Counts, send: (key: string, ids: string[]) => Promise<number | undefined>, onError: () => void) {
  const [state, setState] = useState<{ base: Counts; waiting: Counts }>({ base: server, waiting: {} });
  // 화면이 새로 불러와지면 서버 숫자로 맞춰요. 보내는 중인 것은 어디까지 반영된 숫자인지 알 수 없어서 답을 기다려요.
  const [seen, setSeen] = useState(server);
  if (!sameCounts(seen, server)) {
    setSeen(server);
    setState((s) => {
      const base = { ...server };
      for (const k of Object.keys(s.waiting)) if (s.waiting[k]) base[k] = s.base[k] ?? 0;
      return { ...s, base };
    });
  }

  // 누를 때마다 id를 붙여서, 실패한 뒤 다시 보내도 두 번 세지 않아요
  const queue = useRef(new Map<string, string[]>());
  const sending = useRef(false);

  const flush = async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      for (;;) {
        const next = [...queue.current].find(([, ids]) => ids.length > 0);
        if (!next) break;
        const [key, ids] = next;
        const batch = ids.slice(0, TAP_BATCH_MAX);
        const count = await send(key, batch);
        ids.splice(0, batch.length);
        const left = ids.length;
        setState((s) => ({
          base: { ...s.base, [key]: count ?? (s.base[key] ?? 0) + batch.length },
          waiting: { ...s.waiting, [key]: left },
        }));
      }
    } catch {
      onError(); // 못 보낸 것은 남겨 뒀다가 다음에 누를 때 같이 보내요
    } finally {
      sending.current = false;
    }
  };

  const tap = (key: string) => {
    const ids = queue.current.get(key) ?? [];
    ids.push(crypto.randomUUID());
    queue.current.set(key, ids);
    setState((s) => ({ ...s, waiting: { ...s.waiting, [key]: (s.waiting[key] ?? 0) + 1 } }));
    void flush();
  };

  return { count: (key: string) => (state.base[key] ?? 0) + (state.waiting[key] ?? 0), tap };
}

function sameCounts(a: Counts, b: Counts) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => (a[k] ?? 0) === (b[k] ?? 0));
}
