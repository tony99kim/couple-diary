"use client";

import { useState } from "react";
import { PhotoViewer } from "@/components/photo-viewer";
import { cx } from "@/components/ui";

export function PhotoGrid({ urls, className = "" }: { urls: string[]; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (urls.length === 0) return null;
  return (
    <>
      <div className={cx("grid gap-1.5 overflow-hidden rounded-2xl", urls.length === 1 ? "grid-cols-1" : "grid-cols-2", className)}>
        {urls.map((u, i) => (
          <button
            key={u}
            type="button"
            aria-label={urls.length > 1 ? `사진 ${i + 1} 크게 보기` : "사진 크게 보기"}
            onClick={() => setOpen(i)}
            className={cx("overflow-hidden bg-brand-50", urls.length === 1 ? "aspect-[4/3]" : "aspect-square", urls.length === 3 && i === 0 && "col-span-2 aspect-[2/1]")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls.length === 1 ? u : `${u}?s=thumb`} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          </button>
        ))}
      </div>
      {open !== null && <PhotoViewer urls={urls} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
