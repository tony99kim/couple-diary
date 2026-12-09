"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";

/** 보내는 동안 눌리지 않는 버튼 (두 번 눌러서 두 번 올라가는 걸 막아요) */
export function SubmitButton({ pendingText, children, disabled, ...props }: ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button {...props} disabled={pending || disabled} aria-busy={pending}>
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}
