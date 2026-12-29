"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cx } from "@/components/ui";
import { useBackClose } from "@/lib/use-back-close";
import { gripClass, useSheetDrag } from "@/lib/use-sheet-drag";

/** 휴대폰 키보드가 화면 아래를 가린 높이. 아래에 붙은 창이 키보드 위로 올라오게 해요. */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setHeight(vv.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return height;
}

type Props = {
  title: string;
  /** 닫기 버튼 옆에 둘 버튼 */
  action?: ReactNode;
  onClose: () => void;
  /** 바깥을 눌러도 닫을지 (고치던 글이 있으면 false) */
  closeOnBackdrop?: boolean;
  children: ReactNode;
};

/** 아래에서 올라오는 창. 제목 줄을 잡고 끌어내려도 닫혀요. */
export function NoteSheet({ title, action, onClose, closeOnBackdrop = true, children }: Props) {
  const keyboard = useKeyboardHeight();
  useBackClose(true, onClose);
  const { panel, grip } = useSheetDrag(onClose, !closeOnBackdrop);
  // 창 뒤의 화면이 같이 움직이지 않게
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  // 흐림 효과가 있는 카드 안에서 열면 창이 카드에 갇혀서, 화면 맨 바깥에 그려요
  return createPortal(
    <div
      className="fixed inset-x-0 top-0 z-50 flex items-end justify-center bg-black/30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] md:items-center"
      style={{ bottom: keyboard }}
      onClick={() => closeOnBackdrop && onClose()}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto overscroll-contain rounded-[28px] bg-white p-5 shadow-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <div {...grip} className={cx(gripClass, "-mx-5 -mt-5 flex items-center gap-2 px-5 pt-5")}>
          <h2 className="flex-1 text-[15px] font-bold text-stone-800">{title}</h2>
          {action}
          <button type="button" aria-label="닫기" onClick={onClose} className="flex size-9 items-center justify-center rounded-full bg-stone-100 text-stone-500">
            <X className="size-4" strokeWidth={2.5} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
