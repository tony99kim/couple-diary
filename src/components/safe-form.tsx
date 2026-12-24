"use client";

import { createContext, useState, useTransition, type ComponentProps } from "react";
import { unstable_rethrow } from "next/navigation";

/** SafeForm 안에서 보내는 중인지 (SubmitButton이 같이 써요) */
export const SafeFormPending = createContext(false);

type Props = Omit<ComponentProps<"form">, "action" | "onSubmit"> & {
  action: (fd: FormData) => Promise<unknown>;
  errorText?: string;
};

/**
 * 보내기에 실패해도 고른 것·쓴 글이 그대로 남는 폼.
 * 기본 폼 action은 실패하면 오류 화면으로 바뀌어서 입력한 게 사라졌어요.
 */
export function SafeForm({ action, errorText = "저장하지 못했어요. 고른 건 그대로 있어요. 잠시 뒤 다시 눌러 주세요.", children, ...props }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <SafeFormPending value={pending}>
      <form
        {...props}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          const fd = new FormData(e.currentTarget);
          setError(false);
          start(async () => {
            try {
              await action(fd);
            } catch (err) {
              unstable_rethrow(err);
              setError(true);
            }
          });
        }}
      >
        {children}
        {error && (
          <p role="alert" className="px-1 text-xs font-semibold text-danger-600">
            {errorText}
          </p>
        )}
      </form>
    </SafeFormPending>
  );
}
