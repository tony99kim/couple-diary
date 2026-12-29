"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useBackClose } from "@/lib/use-back-close";
import { useSheetDrag } from "@/lib/use-sheet-drag";
import { cx } from "@/components/ui";

/** 사진 크게 보기: 옆으로 밀거나 화살표로 넘기고, 아래로 끌어내리면 닫혀요 */
export function PhotoViewer({ urls, start, onClose }: { urls: string[]; start: number; onClose: () => void }) {
  const { panel: row, grip } = useSheetDrag(onClose, false, 0.9);
  const [at, setAt] = useState(start);
  useBackClose(true, onClose);

  useEffect(() => {
    const el = row.current;
    if (el) {
      el.scrollTo({ left: start * el.clientWidth, behavior: "instant" });
      el.focus();
    }
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [row, start]);

  // 두 손가락으로 키워 보는 중에는 끌어서 사진을 둘러봐야 해서, 끌어내려 닫기를 쉬어요
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const check = () => setZoomed(view.scale > 1.01);
    check();
    view.addEventListener("resize", check);
    return () => view.removeEventListener("resize", check);
  }, []);

  const go = (i: number) => {
    const el = row.current;
    if (el && i >= 0 && i < urls.length) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  const round = "absolute flex size-11 items-center justify-center rounded-full bg-black/50 text-onbrand";
  const arrow = cx(round, "top-1/2 hidden -translate-y-1/2 md:flex");

  // 흐림 효과가 있는 카드 안에서 열면 창이 카드에 갇혀서, 화면 맨 바깥에 그려요
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="사진 크게 보기"
      className="fixed inset-0 z-50 bg-black/90"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        else if (e.key === "ArrowLeft") go(at - 1);
        else if (e.key === "ArrowRight") go(at + 1);
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        ref={row}
        {...(zoomed ? {} : grip)}
        tabIndex={-1}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className={cx("flex size-full snap-x snap-mandatory overflow-x-auto overscroll-contain outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", !zoomed && "touch-pan-x touch-pinch-zoom")}
      >
        {urls.map((u, i) => (
          <div key={u} className="flex size-full shrink-0 snap-center snap-always items-center justify-center p-4">
            {/* 옆 사진까지만 미리 받아요 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={Math.abs(i - at) <= 1 ? u : `${u}?s=thumb`} alt={`사진 ${i + 1}`} className="max-h-full max-w-full rounded-xl object-contain" />
          </div>
        ))}
      </div>
      <button type="button" aria-label="닫기" className={cx(round, "right-4 top-[max(1rem,env(safe-area-inset-top))]")}>
        <X className="size-5" />
      </button>
      {urls.length > 1 && (
        <>
          <p className="absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] mx-auto w-fit rounded-full bg-black/50 px-3 py-1 text-sm font-semibold text-onbrand">
            {at + 1} / {urls.length}
          </p>
          {at > 0 && (
            <button type="button" aria-label="이전 사진" className={cx(arrow, "left-4")} onClick={(e) => { e.stopPropagation(); go(at - 1); }}>
              <ChevronLeft className="size-6" />
            </button>
          )}
          {at < urls.length - 1 && (
            <button type="button" aria-label="다음 사진" className={cx(arrow, "right-4")} onClick={(e) => { e.stopPropagation(); go(at + 1); }}>
              <ChevronRight className="size-6" />
            </button>
          )}
        </>
      )}
    </div>,
    document.body,
  );
}
