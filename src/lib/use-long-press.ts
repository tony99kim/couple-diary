import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

const HOLD_MS = 450;
const SLIP_PX = 8;

/** 꾹 누른 손을 뗄 때 생기는 누름이 그 자리에 새로 나온 버튼을 누르지 않게 한 번 삼켜요 */
export function swallowClick() {
  const stop = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const done = () =>
    setTimeout(() => {
      window.removeEventListener("click", stop, true);
      window.removeEventListener("pointerup", done);
      window.removeEventListener("pointercancel", done);
    }, 80);
  window.addEventListener("click", stop, true);
  window.addEventListener("pointerup", done);
  window.addEventListener("pointercancel", done);
}

/** 꾹 누르기. 손가락이 움직이면(화면 내리기) 취소돼요. onHold가 없으면 아무 일도 안 해요. */
export function useLongPress(onHold: (() => void) | undefined) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const from = useRef({ x: 0, y: 0 });
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  if (!onHold) return {};
  return {
    onPointerDown: (e: PointerEvent) => {
      cancel();
      if (!e.isPrimary || e.button !== 0) return;
      from.current = { x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => {
        swallowClick();
        navigator.vibrate?.(15);
        onHold();
      }, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      if (Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) > SLIP_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    // 휴대폰에서 꾹 누를 때 뜨는 메뉴 (PC의 오른쪽 클릭은 그대로)
    onContextMenu: (e: MouseEvent) => {
      if ((e.nativeEvent as globalThis.PointerEvent).pointerType === "touch") e.preventDefault();
    },
  };
}
/** 꾹 누르는 동안 글자가 선택되지 않게 */
export const holdClass = "touch-manipulation select-none [-webkit-touch-callout:none]";
