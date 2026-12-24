"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { discardUploads } from "@/app/actions";
import { ScrollRow } from "@/components/scroll-row";
import { compressImage } from "@/lib/image";
import { thumbPath, thumbSrc } from "@/lib/photo-path";

type Props = { value: string[]; onChange: (paths: string[]) => void; max?: number; /** 사진을 올리는 중인지 (그동안 저장 버튼을 막아요) */ onBusy?: (busy: boolean) => void };

export function PhotoPicker({ value, onChange, max = 6, onBusy }: Props) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // 올리는 동안 사진을 빼도 다시 살아나지 않게 늘 최신 목록을 써요
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    onBusy?.(true);
    try {
      await upload(files);
    } finally {
      onBusy?.(false);
      if (input.current) input.current.value = "";
    }
  }

  async function upload(files: FileList) {
    // 큰 라이브러리라 사진을 고를 때 받아요
    const lib = await import("@/lib/supabase/client").catch(() => null);
    if (!lib) return setError("사진을 올리지 못했어요. 인터넷을 확인하고 다시 골라 주세요.");
    const { createClient } = lib;
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getClaims();
    const uid = auth?.claims?.sub;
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
        // 목록용 작은 미리보기도 같이 올려요 (실패해도 원본이 대신 보여요)
        try {
          const small = await compressImage(f, 640, 0.72);
          await supabase.storage.from("photos").upload(thumbPath(path), small, { contentType: small.type, cacheControl: "31536000" });
        } catch {}
        setUrls((u) => ({ ...u, [path]: URL.createObjectURL(blob) }));
        added.push(path);
      } catch {
        setError("사진 하나를 올리지 못했어요.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (!added.length) return;
    // 올리는 사이 화면을 나갔으면 어디에도 안 붙으니 저장소에서 정리해요
    if (!mounted.current) return void discardUploads(added).catch(() => {});
    onChange([...current.current, ...added].slice(0, Math.max(max, current.current.length)));
  }

  return (
    <div>
      <ScrollRow rowClassName="flex gap-2 pb-1">
        {value.map((p) => (
          <div key={p} className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls[p] ?? thumbSrc(p)} alt="" className="size-full object-cover" />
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
      </ScrollRow>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      {error && <p className="mt-1 text-xs text-danger-600">{error}</p>}
    </div>
  );
}
