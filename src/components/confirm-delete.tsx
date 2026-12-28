"use client";

import { useContext, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { SafeFormPending } from "@/components/safe-form";
import { cx } from "@/components/ui";

type Props = {
  label?: string;
  /** 확인 창 제목과, 무엇이 같이 사라지는지 */
  title: string;
  desc: ReactNode;
  confirmLabel?: string;
  /** pill: 빨간 버튼, text: 글자만, icon: 휴지통만 */
  look?: "pill" | "text" | "icon";
  className?: string;
  disabled?: boolean;
  /** 없으면 이 버튼이 들어 있는 form을 보내요 */
  onConfirm?: () => void;
};

const looks = {
  pill: "bg-danger-50 px-4 py-2 text-sm text-danger-600 active:bg-danger-100",
  text: "px-2 py-2 text-xs text-danger-600 active:bg-danger-50",
  icon: "size-9 text-danger-600 active:bg-danger-50",
};

/** 삭제 버튼: 누르면 무엇이 사라지는지 빨간 경고 창으로 보여 주고, 거기서 한 번 더 눌러야 지워져요. */
export function ConfirmDelete({ label = "삭제", title, desc, confirmLabel = "삭제하기", look = "pill", className, disabled, onConfirm }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);
  const status = useFormStatus();
  const safePending = useContext(SafeFormPending);
  const pending = status.pending || safePending;
  return (
    <>
      <button
        ref={button}
        type="button"
        disabled={pending || disabled}
        aria-label={look === "icon" ? label : undefined}
        onClick={() => setAsking(true)}
        className={cx("inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition active:scale-[0.97] disabled:opacity-50", looks[look], className)}
      >
        {look !== "text" && <Trash2 className="size-4" />}
        {look !== "icon" && (pending ? "지우는 중…" : label)}
      </button>
      {asking && (
        <ConfirmSheet
          title={title}
          desc={desc}
          confirmLabel={confirmLabel}
          onClose={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            if (onConfirm) onConfirm();
            else button.current?.form?.requestSubmit();
          }}
        />
      )}
    </>
  );
}
