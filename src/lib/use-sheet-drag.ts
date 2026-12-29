"use client";

import { useRef, type PointerEvent } from "react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 아래에서 올라온 창의 위쪽을 잡고 끌어내려 닫기. 손가락으로만 돼요 (마우스는 X나 바깥 누르기).
 * careful: 고치던 글이 있을 수 있는 창이에요. 튕겨서는 안 닫히고 더 많이 내려야 해요.
 * onClose가 "저장 안 했어요"라고 물으며 창을 남겨 두면 제자리로 돌아와요.
 * dim: 뒤 화면을 어둡게 한 정도
 */
export function useSheetDrag(onClose: () => void, careful = false, dim = 0.3) {
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; at: number } | null>(null);

  const place = (dy: number) => {
    const el = panel.current;
    if (!el) return;
    el.style.transform = dy ? `translateY(${dy}px)` : "";
    // 내려갈수록 뒤 화면이 밝아져요
    if (el.parentElement) el.parentElement.style.backgroundColor = dy > 0 ? `rgb(0 0 0 / ${dim * Math.max(0, 1 - dy / el.offsetHeight)})` : "";
  };

  const back = () => {
    const el = panel.current;
    if (!el) return;
    const from = el.style.transform;
    place(0);
    if (from && !calm()) el.animate([{ transform: from }, { transform: "none" }], { duration: 180, easing: "ease-out" });
  };

  const close = async (dy: number) => {
    const el = panel.current;
    if (!el) return;
    if (!careful && !calm()) {
      const down = el.offsetHeight + 40;
      place(down);
      await el.animate([{ transform: `translateY(${dy}px)` }, { transform: `translateY(${down}px)` }], { duration: 160, easing: "ease-in" }).finished.catch(() => {});
    }
    onClose();
    // 닫히지 않았으면 (묻는 중이거나 저장하는 중이면) 돌아와요
    setTimeout(() => panel.current === el && back(), 60);
  };

  const grip = {
    onPointerDown: (e: PointerEvent) => {
      const at = e.target as Element;
      if (!e.isPrimary || e.pointerType === "mouse" || at.closest("button, a, input") || !e.currentTarget.contains(at)) return;
      drag.current = { id: e.pointerId, y: e.clientY, at: e.timeStamp };
    },
    onPointerMove: (e: PointerEvent) => {
      const d = drag.current;
      if (d?.id === e.pointerId) place(Math.max(0, e.clientY - d.y));
    },
    onPointerUp: (e: PointerEvent) => {
      const d = drag.current;
      const el = panel.current;
      if (!el || d?.id !== e.pointerId) return;
      drag.current = null;
      const dy = e.clientY - d.y;
      const flick = !careful && dy >= 30 && dy / Math.max(1, e.timeStamp - d.at) >= 0.4;
      if (flick || dy >= Math.min(careful ? 180 : 110, el.offsetHeight * (careful ? 0.6 : 0.4))) void close(dy);
      else back();
    },
    onPointerCancel: (e: PointerEvent) => {
      if (drag.current?.id !== e.pointerId) return;
      drag.current = null;
      back();
    },
  };
  return { panel, grip };
}

/** 잡는 곳(제목 줄)에 붙여요. 터치 기기에서는 위에 작은 손잡이가 보여요. */
export const gripClass =
  "relative touch-none before:absolute before:left-1/2 before:top-2 before:hidden before:h-1 before:w-10 before:-translate-x-1/2 before:rounded-full before:bg-stone-200 pointer-coarse:before:block";
