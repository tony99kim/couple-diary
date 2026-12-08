"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";

type Props = { value: string[]; onChange: (paths: string[]) => void; max?: number };

export function PhotoPicker({ value, onChange, max = 6 }: Props) {
  const [supabase] = useState(() => createClient());
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const missing = value.filter((p) => !urls[p]);
    if (missing.length === 0) return;
    supabase.storage
      .from("photos")
      .createSignedUrls(missing, 3600)
      .then(({ data }) => {
        const next: Record<string, string> = {};
        for (const d of data ?? []) if (d.path && d.signedUrl) next[d.path] = d.signedUrl;
        setUrls((u) => ({ ...u, ...next }));
      });
  }, [value, urls, supabase]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) return setError("로그인이 필요해요.");
    const list = [...files].slice(0, max - value.length);
    setUploading(list.length);
    const added: string[] = [];
    for (const f of list) {
      try {
        const blob = await compressImage(f);
        const ext = blob.type === "image/webp" ? "webp" : "jpg";
        const path = `${uid}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("photos").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
        if (upErr) throw upErr;
        setUrls((u) => ({ ...u, [path]: URL.createObjectURL(blob) }));
        added.push(path);
      } catch {
        setError("사진 하나를 올리지 못했어요.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    onChange([...value, ...added]);
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {value.map((p) => (
          <div key={p} className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-50">
            {urls[p] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urls[p]} alt="" className="size-full object-cover" />
            )}
            <button
              type="button"
              aria-label="사진 빼기"
              onClick={() => onChange(value.filter((x) => x !== p))}
              className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/50 text-onbrand"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {Array.from({ length: uploading }).map((_, i) => (
          <div key={`u${i}`} className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-400">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ))}
        {value.length + uploading < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex size-20 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand-200 text-brand-400"
          >
            <ImagePlus className="size-5" />
            <span className="text-[11px] font-semibold">
              {value.length}/{max}
            </span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      {error && <p className="mt-1 text-xs text-brand-600">{error}</p>}
    </div>
  );
}
