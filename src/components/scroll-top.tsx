"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { cx } from "@/components/ui";
import { scrollToTop } from "@/lib/scroll-top";

/** 이만큼 내려가면 보여요 */
const SHOW_AT = 320;

/** 아래로 내려가면 나타나는 "맨 위로" 버튼 */
export function ScrollTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const update = () => setShow(window.scrollY > SHOW_AT);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <div className="scroll-top pointer-events-none fixed inset-x-0 z-10 mx-auto flex max-w-md justify-end px-5 md:max-w-2xl md:px-8">
      <button
        type="button"
        aria-label="맨 위로"
        onClick={scrollToTop}
        className={cx(
          "flex size-11 items-center justify-center rounded-full bg-white/95 text-brand-600 shadow-soft ring-1 ring-brand-200 backdrop-blur transition active:scale-90",
          show ? "pointer-events-auto opacity-100" : "invisible translate-y-2 opacity-0",
        )}
      >
        <ArrowUp className="size-5" strokeWidth={2.5} />
      </button>
    </div>
  );
}
