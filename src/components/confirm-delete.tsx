"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cx } from "@/components/ui";

/**
 * 삭제 버튼: 한 번 누르면 "정말 삭제?"로 바뀌고, 한 번 더 눌러야 지워져요.
 * 3초 안에 다시 안 누르면 원래대로 돌아가요.
 */
export function ConfirmDelete({ label = "삭제", confirmLabel = "정말 삭제?", className = "" }: { label?: ReactNode; confirmLabel?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type={armed ? "submit" : "button"}
      disabled={pending}
      onClick={(e) => {
        if (!armed) {
          e.preventDefault();
          setArmed(true);
        }
      }}
      className={cx(className, armed && "!text-brand-600 font-bold")}
    >
      {pending ? "지우는 중…" : armed ? confirmLabel : label}
    </button>
  );
}
