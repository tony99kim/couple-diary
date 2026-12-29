"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ClipboardPaste, Plus, X } from "lucide-react";
import { addWish, linkTitle } from "@/app/actions";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { PRICES, parseShared, type WishKind, type WishKindMeta } from "@/lib/wish";
import { cx, inputClass } from "@/components/ui";
import { grow } from "@/lib/grow";

type Props = {
  kind: WishKind;
  meta: WishKindMeta;
  /** 다른 앱에서 공유받은 이름·링크 (공유 화면에서 써요) */
  initial?: { title: string; url: string };
  /** 처음부터 펼쳐 두기 */
  defaultOpen?: boolean;
  onAdded?: () => void;
};

/**
 * 위시 추가 창: 누르면 스르륵 펼쳐지고, 오른쪽 위 X나 제목 줄로 접어요.
 * 추가하면 칸을 비우고 저절로 접혀요 (체크 목록은 이어서 적게 열어 둬요).
 * 네이버 지도 링크를 넣으면 이름이 비어 있을 때 가게 이름을 찾아 채워 줘요.
 */
export function WishAdd({ kind, meta, initial, defaultOpen = false, onAdded }: Props) {
  const { label, emoji, placeholder } = meta;
  const [open, setOpen] = useState(defaultOpen);
  const [error, setError] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [price, setPrice] = useState<number | null>(null);
  const [trip, setTrip] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLInputElement>(null);
  const url = useRef<HTMLInputElement>(null);
  const lookup = useRef(0);
  const lastLink = useRef("");
  const located = meta.area;
  // 체크 목록은 이름만 적고 이어서 더 적어요 (링크와 메모는 눌러서 수정할 때 넣어요)
  const brief = meta.form === "check" && !initial;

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
          <SafeForm
            ref={form}
            action={async (fd) => {
              setError(null);
              await addWish(fd);
              form.current?.reset();
              setPrice(null);
              setTrip(false);
              if (brief) title.current?.focus({ preventScroll: true });
              else hide();
              onAdded?.();
            }}
            errorText="추가하지 못했어요. 적은 건 그대로 있어요. 잠시 뒤 다시 눌러 주세요."
            className="flex flex-col gap-2 px-5 pb-5 pt-3"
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
            {located && <input name="area" maxLength={20} placeholder="동네 (선택) 예: 성수, 연남동" className={inputClass} />}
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
            {!brief && <textarea name="memo" rows={1} ref={grow} onInput={(e) => grow(e.currentTarget)} maxLength={500} placeholder="메모 (선택)" className={cx(inputClass, "field-sizing-content resize-none")} />}
            {error && <p className="px-1 text-sm text-danger-600">{error}</p>}
            <SubmitButton size="lg" className="mt-1" pendingText="추가하는 중…">
              {emoji} 추가
            </SubmitButton>
          </SafeForm>
        </div>
      </div>
    </section>
  );
}
