"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Plus, X } from "lucide-react";
import { addWish } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { cx, inputClass } from "@/components/ui";

type Props = { kind: string; label: string; emoji: string; placeholder: string };

/**
 * 위시 추가 창: 누르면 스르륵 펼쳐지고, 오른쪽 위 X나 제목 줄로 접어요.
 * 추가하면 칸을 비우고 저절로 접혀요.
 */
export function WishAdd({ kind, label, emoji, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLInputElement>(null);

  const show = () => {
    // 펼친 뒤 같은 탭(누름) 안에서 바로 focus해야 휴대폰 키보드가 올라와요
    flushSync(() => {
      setOpen(true);
      setError(null);
    });
    title.current?.focus({ preventScroll: true });
  };
  const hide = () => {
    setOpen(false);
    setError(null);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  return (
    <section className="rounded-[28px] bg-white/90 shadow-soft ring-1 ring-brand-100/60 transition-[padding] duration-300">
      <div className={cx("flex items-center gap-2 transition-all duration-300", open ? "px-5 pt-4" : "px-0")}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => (open ? hide() : show())}
          className={cx(
            "flex flex-1 items-center gap-2 rounded-[28px] font-semibold transition-all duration-300",
            open ? "justify-start py-1 text-stone-700" : "justify-center py-4 text-brand-600",
          )}
        >
          {!open && <Plus className="size-5" />}
          {label} 추가하기
        </button>
        <button
          type="button"
          aria-label="닫기"
          tabIndex={open ? 0 : -1}
          onClick={hide}
          className={cx(
            "flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-500 transition-all duration-300 active:scale-90",
            open ? "opacity-100" : "pointer-events-none w-0 opacity-0",
          )}
        >
          <X className="size-4" strokeWidth={2.5} />
        </button>
      </div>

      <div
        className={cx(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
        inert={!open}
      >
        <div className="overflow-hidden">
          <form
            ref={form}
            action={async (fd) => {
              try {
                await addWish(fd);
                form.current?.reset();
                hide();
              } catch {
                setError("추가하지 못했어요. 다시 시도해 주세요.");
              }
            }}
            className="flex flex-col gap-2 px-5 pb-5 pt-3"
          >
            <input type="hidden" name="kind" value={kind} />
            <input ref={title} name="title" required maxLength={100} placeholder={placeholder} className={inputClass} />
            <input name="url" maxLength={2000} inputMode="url" autoCapitalize="off" placeholder="인스타·지도 링크 붙여넣기 (선택)" className={inputClass} />
            <input name="memo" maxLength={500} placeholder="메모 (선택)" className={inputClass} />
            {error && <p className="px-1 text-sm text-brand-600">{error}</p>}
            <SubmitButton size="lg" className="mt-1" pendingText="추가하는 중…">
              {emoji} 추가
            </SubmitButton>
          </form>
        </div>
      </div>
    </section>
  );
}
