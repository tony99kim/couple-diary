"use client";

import { useEffect, useRef } from "react";
import { discardUploads } from "@/app/actions";

/**
 * 사진을 올려 놓고 저장하지 않은 채 화면을 나가면 그 사진을 저장소에서 정리해요.
 * 저장하는 중이거나 저장한 뒤에는 건드리지 않아요. (서버에서도 쓰이는 사진인지 한 번 더 확인해요)
 */
export function useUnsavedUploads(initial: string[]) {
  const base = useRef(new Set(initial));
  const fresh = useRef(new Set<string>());
  const saving = useRef(false);

  useEffect(
    () => () => {
      if (saving.current || fresh.current.size === 0) return;
      discardUploads([...fresh.current]).catch(() => {});
    },
    [],
  );

  return {
    /** PhotoPicker onChange에 같이 불러요 */
    track(next: string[]) {
      for (const p of next) if (!base.current.has(p)) fresh.current.add(p);
    },
    /** 저장 시작 (저장 중에 화면이 바뀌어도 지우지 않아요) */
    start() {
      saving.current = true;
    },
    /** 저장 끝. ok면 지금까지 올린 사진은 이제 정리 대상이 아니에요 */
    done(ok: boolean) {
      saving.current = false;
      if (ok) fresh.current.clear();
    },
  };
}
