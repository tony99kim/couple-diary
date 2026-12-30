"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ImagePlus, Loader2, X } from "lucide-react";
import { discardUploads } from "@/app/actions";
import { ScrollRow } from "@/components/scroll-row";
import { cx } from "@/components/ui";
import { compressImage } from "@/lib/image";
import { smoothScroll } from "@/lib/scroll-top";
import { thumbPath, thumbSrc } from "@/lib/photo-path";

/** 다른 곳에 둔 버튼으로 사진 고르기 */
export type PhotoPickerHandle = { open: () => void };

type Props = { ref?: Ref<PhotoPickerHandle>; value: string[]; onChange: (paths: string[]) => void; max?: number; /** 사진이 없을 때는 점선 칸을 숨겨요 (다른 버튼으로 열 때) */ quiet?: boolean; /** 사진을 올리는 중인지 (그동안 저장 버튼을 막아요) */ onBusy?: (busy: boolean) => void };

/** 한 줄이라 옆으로만 움직여요 */
const onlySideways: Modifier = ({ transform }) => ({ ...transform, y: 0 });

export function PhotoPicker({ ref, value, onChange, max = 6, quiet, onBusy }: Props) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({ open: () => input.current?.click() }), []);
  const sensors = useSensors(
    // 꾹 눌러야 집혀요. 그 전에 손가락이 움직이면 평소처럼 줄이 옆으로 넘어가요.
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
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
    const list = [...files].slice(0, max - value.length);
    setUploading(list.length);
    // 긴 글 아래에 있어도 올라가는 사진이 보이게 (올리는 칸이 그려진 다음에)
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: "nearest", behavior: smoothScroll() }));
    onBusy?.(true);
    try {
      await upload(list);
    } finally {
      setUploading(0);
      onBusy?.(false);
      if (input.current) input.current.value = "";
    }
  }

  async function upload(list: File[]) {
    // 큰 라이브러리라 사진을 고를 때 받아요
    const lib = await import("@/lib/supabase/client").catch(() => null);
    if (!lib) return setError("사진을 올리지 못했어요. 인터넷을 확인하고 다시 골라 주세요.");
    const { createClient } = lib;
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getClaims();
    const uid = auth?.claims?.sub;
    if (!uid) return setError("로그인이 필요해요.");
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

  const empty = quiet && value.length === 0 && uploading === 0;
  return (
    <div ref={box} className={cx("scroll-mb-44", quiet && !empty && "mt-2 border-t border-brand-100 pt-3")}>
      {!empty && <ScrollRow rowClassName="flex gap-2 pb-1">
        <DndContext
          id="photos"
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[onlySideways]}
          accessibility={{ screenReaderInstructions: { draggable: "스페이스를 누르면 사진을 집고, 방향키로 옮긴 뒤 스페이스로 내려놓아요." } }}
          onDragStart={() => void navigator.vibrate?.(15)}
          onDragEnd={({ active, over }) => {
            const from = value.indexOf(String(active.id));
            const to = value.indexOf(String(over?.id));
            if (from >= 0 && to >= 0 && from !== to) onChange(arrayMove(value, from, to));
          }}
        >
          <SortableContext items={value} strategy={horizontalListSortingStrategy}>
            {value.map((p, i) => (
              <Photo key={p} path={p} src={urls[p] ?? thumbSrc(p)} label={`사진 ${i + 1}`} sortable={value.length > 1} onRemove={() => onChange(value.filter((x) => x !== p))} />
            ))}
          </SortableContext>
        </DndContext>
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
      </ScrollRow>}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      {value.length > 1 && <p className="mt-1 text-xs text-stone-400">사진을 꾹 눌러 끌면 순서가 바뀌어요.</p>}
      {error && <p className="mt-1 text-xs text-danger-600">{error}</p>}
    </div>
  );
}

function Photo({ path, src, label, sortable, onRemove }: { path: string; src: string; label: string; sortable: boolean; onRemove: () => void }) {
  const { listeners, attributes, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: path, disabled: !sortable });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // 마우스로 사진을 끌 때 줄까지 같이 움직이지 않게 (scroll-row.tsx)
      onPointerDown={(e) => sortable && e.stopPropagation()}
      className={cx("relative size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-50", isDragging && "z-10 shadow-lg ring-2 ring-brand-300")}
    >
      <div
        ref={setActivatorNodeRef}
        {...(sortable ? { ...attributes, ...listeners, "aria-label": `${label}, 순서 바꾸기` } : {})}
        // 꾹 누르는 동안 사진 메뉴가 뜨지 않게
        onContextMenu={(e) => sortable && e.preventDefault()}
        className={cx("size-full", sortable && "touch-manipulation select-none [-webkit-touch-callout:none]")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} className="pointer-events-none size-full object-cover" />
      </div>
      <button type="button" aria-label="사진 빼기" onClick={onRemove} className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/50 text-onbrand">
        <X className="size-3.5" />
      </button>
    </div>
  );
}
