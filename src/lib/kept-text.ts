import { useCallback, type FormEvent } from "react";

/** 쓰던 글을 이 기기에만 잠깐 보관해요. 앱이 새로 열려도 남고, 보내거나 로그아웃하면 지워져요 (logout-button.tsx). */
const PREFIX = "kept:";
const KEEP_MS = 14 * 86400000;

export function readKept<T>(key: string, now = Date.now()): T | null {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null");
    return d && now - d.at < KEEP_MS ? (d.value as T) : null;
  } catch {
    return null;
  }
}

export function writeKept(key: string, value: unknown, now = Date.now()) {
  try {
    // 오래 두고 안 보낸 글은 쌓이지 않게 같이 정리해요
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX) && readKept(k.slice(PREFIX.length), now) === null) localStorage.removeItem(k);
    localStorage.setItem(PREFIX + key, JSON.stringify({ at: now, value }));
  } catch {}
}

export function dropKept(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {}
}

/**
 * 입력칸 하나의 쓰던 글을 보관해요. stored는 이미 저장된 글이에요.
 * 보관한 뒤 저장된 글이 바뀌었으면(다른 기기에서 보냈거나 고쳤으면) 되살리지 않아요.
 */
export function useKept(key: string, stored = "") {
  // 폼으로 보낸 줄바꿈은 \r\n으로 저장돼서, 입력칸의 글(\n)과 맞춰 비교해요
  const saved = stored.replaceAll("\r\n", "\n");
  const restore = useCallback(
    (el: HTMLInputElement | HTMLTextAreaElement | null) => {
      if (!el || el.value !== saved) return;
      const d = readKept<{ saved: string; text: string }>(key);
      if (d?.saved === saved && typeof d.text === "string") el.value = d.text;
    },
    [key, saved],
  );
  const onInput = (e: FormEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const text = e.currentTarget.value;
    if (text === saved || !text.trim()) dropKept(key);
    else writeKept(key, { saved, text });
  };
  return { restore, onInput, drop: () => dropKept(key) };
}
