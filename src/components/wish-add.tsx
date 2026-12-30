"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ClipboardPaste } from "lucide-react";
import { addWish, linkTitle } from "@/app/actions";
import { AddFab } from "@/components/add-fab";
import { NoteSheet } from "@/components/note-sheet";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { PRICES, parseShared, type WishKind, type WishKindMeta } from "@/lib/wish";
import { cx, inputClass } from "@/components/ui";
import { grow } from "@/lib/grow";

type FormProps = {
  kind: WishKind;
  meta: WishKindMeta;
  /** 미리 채울 것: 다른 앱에서 공유받은 이름과 링크, 또는 창을 닫기 전에 적던 것 */
  initial?: Record<string, string>;
  /** 공유받은 화면인지 (체크 목록에도 링크를 넣을 수 있게) */
  shared?: boolean;
  /** 추가한 뒤. 체크 목록은 이어서 적게 칸만 비우고 부르지 않아요 */
  onAdded: () => void;
};

/** 위시 추가: 오른쪽 아래 +를 누르면 창이 올라와요. 추가하기 전에 닫아도 적던 것은 남아 있어요. */
export function WishAdd({ kind, meta }: Pick<FormProps, "kind" | "meta">) {
  const [open, setOpen] = useState(false);
  const [kept, setKept] = useState<Record<string, string>>();
  const box = useRef<HTMLDivElement>(null);
  const show = () => {
    // 창을 띄운 뒤 같은 누름 안에서 바로 focus해야 휴대폰 키보드가 올라와요
    flushSync(() => setOpen(true));
    box.current?.querySelector<HTMLInputElement>("input[name=title]")?.focus({ preventScroll: true });
  };
  const close = () => {
    const form = box.current?.querySelector("form");
    if (form) setKept(Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)])));
    setOpen(false);
  };
  return (
    <>
      <AddFab label={`${meta.label} 추가하기`} onClick={show} />
      {open && (
        <NoteSheet title={`${meta.emoji} ${meta.label} 추가하기`} onClose={close}>
          <div ref={box}>
            <WishForm
              kind={kind}
              meta={meta}
              initial={kept}
              onAdded={() => {
                setKept(undefined);
                setOpen(false);
              }}
            />
          </div>
        </NoteSheet>
      )}
    </>
  );
}

/** 위시를 적는 칸들. 네이버 지도 링크를 넣으면 이름이 비어 있을 때 가게 이름을 찾아 채워 줘요. */
export function WishForm({ kind, meta, initial, shared, onAdded }: FormProps) {
  const { emoji, placeholder } = meta;
  const [error, setError] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [price, setPrice] = useState<number | null>(Number(initial?.price) || null);
  const [trip, setTrip] = useState(initial?.trip === "true");
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLInputElement>(null);
  const url = useRef<HTMLInputElement>(null);
  const lookup = useRef(0);
  const lastLink = useRef("");
  const located = meta.area;
  // 체크 목록은 이름만 적고 이어서 더 적어요 (링크와 메모는 눌러서 수정할 때 넣어요)
  const brief = meta.form === "check" && !shared;

  /** 붙여넣은 글에서 링크·이름을 채우고, 이름이 없으면 링크에서 찾아봐요 */
  const fill = (raw: string) => {
    const got = parseShared(raw);
    if (!got.url) return false;
    if (got.url && url.current) url.current.value = got.url;
    if (title.current && !title.current.value.trim() && got.title) title.current.value = got.title;
    if (got.url && title.current && !title.current.value.trim()) {
      lastLink.current = got.url;
      findTitle(got.url);
    }
    return true;
  };

  const findTitle = (link: string) => {
    // 이름 찾기는 네이버 지도 링크만 돼요 (인스타는 이름을 알려 주지 않아요)
    if (!/^https?:\/\/([\w-]+\.)*(naver\.me|naver\.com)\//i.test(link)) return;
    const n = ++lookup.current;
    setFinding(true);
    linkTitle(link)
      .then((t) => {
        if (n !== lookup.current) return;
        if (t && title.current && !title.current.value.trim()) title.current.value = t;
      })
      .catch(() => {})
      .finally(() => n === lookup.current && setFinding(false));
  };

  const paste = async () => {
    setError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!fill(text)) setError("복사한 링크가 없어요.");
    } catch {
      setError("붙여넣기를 허용해 주세요. 링크 칸을 길게 눌러 붙여넣어도 돼요.");
    }
  };

  // 공유받은 링크인데 이름을 못 받았으면 찾아봐요
  useEffect(() => {
    if (initial?.url && !initial.title) findTitle(initial.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SafeForm
      ref={form}
      action={async (fd) => {
        setError(null);
        await addWish(fd);
        if (!brief) return onAdded();
        form.current?.reset();
        title.current?.focus({ preventScroll: true });
      }}
      errorText="추가하지 못했어요. 적은 건 그대로 있어요. 잠시 뒤 다시 눌러 주세요."
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="kind" value={kind} />
      <input
        ref={title}
        name="title"
        required
        maxLength={100}
        defaultValue={initial?.title}
        placeholder={finding ? "링크에서 이름 찾는 중…" : placeholder}
        onInput={() => {
          // 직접 쓰기 시작하면 찾던 이름으로 덮지 않아요
          lookup.current++;
          setFinding(false);
        }}
        className={inputClass}
      />
      {!brief && <div className="flex gap-2">
        <input
          ref={url}
          name="url"
          maxLength={2000}
          inputMode="url"
          autoCapitalize="off"
          defaultValue={initial?.url}
          placeholder={located ? "인스타·지도 링크 (선택)" : "링크 (선택)"}
          onPaste={(e) => {
            if (fill(e.clipboardData.getData("text"))) e.preventDefault();
          }}
          onChange={(e) => {
            // 휴대폰 키보드의 클립보드로 넣으면 붙여넣기 이벤트가 안 와서, 바뀔 때도 확인해요
            const v = e.target.value.trim();
            if (/^https?:\/\/\S+$/i.test(v) && title.current && !title.current.value.trim() && v !== lastLink.current) {
              lastLink.current = v;
              findTitle(v);
            }
          }}
          className={inputClass}
        />
        <button
          type="button"
          onClick={paste}
          className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-2xl bg-brand-50 px-3.5 text-sm font-semibold text-brand-600 active:scale-[0.97]"
        >
          <ClipboardPaste className="size-4" /> 붙여넣기
        </button>
      </div>}
      {located && <p className="px-1 text-xs text-stone-400">네이버 지도 링크를 넣으면 가게 이름을 찾아 채워 줘요.</p>}
      {meta.trip && (
        <div className="grid grid-cols-2 gap-1 rounded-full bg-brand-50/70 p-1">
          <input type="hidden" name="trip" value={String(trip)} />
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => setTrip(v)}
              className={cx(
                "whitespace-nowrap rounded-full py-2 text-sm font-semibold transition",
                trip === v ? "bg-white text-brand-600 shadow-soft" : "text-stone-500",
              )}
            >
              {v ? "✈️ 여행" : "💕 데이트"}
            </button>
          ))}
        </div>
      )}
      {located && <input name="area" maxLength={20} defaultValue={initial?.area} placeholder="동네 (선택) 예: 성수, 연남동" className={inputClass} />}
      {meta.price && (
        <div className="flex flex-wrap gap-1.5">
          <input type="hidden" name="price" value={price ?? ""} />
          {Object.entries(PRICES).map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPrice(price === Number(k) ? null : Number(k))}
              className={cx(
                "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition",
                price === Number(k) ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-500",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      {!brief && <textarea name="memo" rows={1} defaultValue={initial?.memo} ref={grow} onInput={(e) => grow(e.currentTarget)} maxLength={500} placeholder="메모 (선택)" className={cx(inputClass, "field-sizing-content resize-none")} />}
      {error && <p className="px-1 text-sm text-danger-600">{error}</p>}
      <SubmitButton size="lg" className="mt-1" pendingText="추가하는 중…">
        {emoji} 추가
      </SubmitButton>
    </SafeForm>
  );
}
