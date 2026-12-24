"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "@/components/ui";
import { smoothScroll } from "@/lib/scroll-top";

type Props = {
  children: ReactNode;
  /** 바깥 여백 */
  className?: string;
  /** 옆으로 움직이는 줄의 모양 */
  rowClassName?: string;
  /** 바뀔 때마다 고른 것([aria-current])이 가운데 오게 밀어요 */
  follow?: string;
};

/**
 * 옆으로 넘기는 줄. 휴대폰에서는 손가락으로 밀고, PC에서는 마우스로 끌거나 양쪽 화살표를 눌러요.
 * 화살표는 마우스를 쓰는 기기에서, 그쪽에 더 있을 때만 보여요.
 */
export function ScrollRow({ children, className, rowClassName, follow }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [more, setMore] = useState({ left: false, right: false });

  useEffect(() => {
    const box = row.current;
    if (!box) return;
    const update = () => {
      const left = box.scrollLeft > 4;
      const right = box.scrollLeft + box.clientWidth < box.scrollWidth - 4;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    const size = new ResizeObserver(update);
    size.observe(box);
    if (box.firstElementChild) size.observe(box.firstElementChild);
    const content = new MutationObserver(update);
    content.observe(box, { childList: true, subtree: true, characterData: true });
    box.addEventListener("scroll", update, { passive: true });
    return () => {
      size.disconnect();
      content.disconnect();
      box.removeEventListener("scroll", update);
    };
  }, []);

  useEffect(() => {
    const box = row.current;
    const tab = follow === undefined ? null : box?.querySelector<HTMLElement>("[aria-current]");
    if (box && tab) box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
  }, [follow]);

  // 마우스로 끌기. 줄 밖으로 나가도 이어지게 창 전체에서 들어요.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      const box = row.current;
      if (!d || !box || e.pointerType !== "mouse") return;
      if (!(e.buttons & 1)) {
        drag.current = null;
        return;
      }
      if (Math.abs(e.clientX - d.x) > 5) d.moved = true;
      if (d.moved) box.scrollLeft = d.left - (e.clientX - d.x);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const go = (way: 1 | -1) => {
    const box = row.current;
    box?.scrollBy({ left: way * box.clientWidth * 0.7, behavior: smoothScroll() });
  };
  const arrow =
    "absolute top-1/2 z-[1] hidden size-8 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-600 shadow-soft ring-1 ring-brand-200 active:scale-95 [@media(hover:hover)_and_(pointer:fine)]:flex";

  return (
    <div className={cx("relative min-w-0", className)}>
      <div
        ref={row}
        className={cx("relative overflow-x-auto [scrollbar-width:none]", rowClassName)}
        onPointerDown={(e) => {
          drag.current = e.pointerType === "mouse" && e.button === 0 ? { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false } : null;
        }}
        // 끌다가 놓은 것은 누른 것으로 치지 않아요
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
          }
          drag.current = null;
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        {children}
      </div>
      {/* 키보드로는 탭 키로 옮기면 줄이 저절로 따라와서, 화살표는 마우스용이에요 */}
      {more.left && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => go(-1)} className={cx(arrow, "left-1")}>
          <ChevronLeft className="size-4" strokeWidth={2.5} />
        </button>
      )}
      {more.right && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => go(1)} className={cx(arrow, "right-1")}>
          <ChevronRight className="size-4" strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}
