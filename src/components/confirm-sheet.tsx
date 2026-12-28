"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert } from "lucide-react";
import { useBackClose } from "@/lib/use-back-close";
import { Button } from "@/components/ui";

type Props = {
  title: string;
  /** 무엇이 같이 사라지는지 */
  desc: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
};

/** 되돌릴 수 없는 일을 하기 전에 빨간 경고로 한 번 더 물어보는 창 */
export function ConfirmSheet({ title, desc, confirmLabel, onConfirm, onClose }: Props) {
  useBackClose(true, onClose);
  useEffect(() => {
    // 다른 창 위에서 열렸으면 그 창이 이미 뒤 화면을 멈춰 뒀어요
    if (document.body.style.overflow === "hidden") return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] md:items-center"
      // 창 안에서 누른 것이 이 창을 연 카드나 아래 창까지 전해지지 않게 해요
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key !== "Escape") return;
        // 아래에 열린 창까지 같이 닫히지 않게
        e.preventDefault();
        onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
        className="w-full max-w-sm rounded-[28px] bg-white p-6 text-center shadow-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-danger-50 text-danger-600">
          <TriangleAlert className="size-7" strokeWidth={2.2} />
        </span>
        <h2 id="confirm-title" className="mt-3 break-keep text-lg font-bold text-stone-900">
          {title}
        </h2>
        <p id="confirm-desc" className="mt-1.5 break-keep text-sm leading-6 text-stone-600">
          {desc}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          {/* 엔터를 잘못 눌러도 지워지지 않게 취소에 먼저 가 있어요 */}
          <Button type="button" variant="neutral" autoFocus onClick={onClose}>
            취소
          </Button>
          <Button type="button" variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
