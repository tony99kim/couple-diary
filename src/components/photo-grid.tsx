"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { cx } from "@/components/ui";

export function PhotoGrid({ urls, className = "" }: { urls: string[]; className?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  if (urls.length === 0) return null;
  return (
    <>
      <div className={cx("grid gap-1.5 overflow-hidden rounded-2xl", urls.length === 1 ? "grid-cols-1" : "grid-cols-2", className)}>
        {urls.map((u, i) => (
          <button
            key={u}
            type="button"
            onClick={() => setOpen(u)}
            className={cx("overflow-hidden bg-brand-50", urls.length === 1 ? "aspect-[4/3]" : "aspect-square", urls.length === 3 && i === 0 && "col-span-2 aspect-[2/1]")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls.length === 1 ? u : `${u}?s=thumb`} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          </button>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={open} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
          <button aria-label="닫기" className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] rounded-full bg-white/20 p-2 text-onbrand">
            <X className="size-5" />
          </button>
        </div>
      )}
    </>
  );
}
