"use client";

import { useEffect, useRef } from "react";

type Watcher = { onclose: (() => void) | null; destroy: () => void };

/**
 * 떠 있는 창을 휴대폰 뒤로가기로 닫아요. 화면은 그대로 있고 창만 닫혀요.
 * 브라우저의 CloseWatcher를 써서 방문 기록을 건드리지 않아요. 없는 브라우저(아이폰 등)에서는 X로 닫아요.
 */
export function useBackClose(open: boolean, onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    const Close = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!open || !Close) return;
    let watcher: Watcher | null = null;
    const watch = () => {
      watcher = new Close();
      watcher.onclose = () => {
        // 한 번 쓰면 끝나서 새로 만들어요. "저장 안 했어요"라고 물으며 창이 남아 있을 수 있거든요 (닫혔으면 아래에서 치워요).
        watch();
        latest.current();
      };
    };
    watch();
    return () => watcher?.destroy();
  }, [open]);
}
