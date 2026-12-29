"use client";

import { useState } from "react";
import { ExternalLink, MapPin, Pencil } from "lucide-react";
import { updateWish } from "@/app/actions";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { grow } from "@/lib/grow";
import { PRICES, type PriceTier } from "@/lib/wish";

type Props = {
  id: string;
  kind: string;
  label: string;
  title: string;
  url: string | null;
  urlLabel: string | null;
  memo: string | null;
  by: string | null;
  area: string | null;
  price: PriceTier | null;
  trip: boolean;
};

/** 위시 자세히 보기: 이름·링크·메모를 보고, "수정"로 바로 수정해요 */
export function WishInfo({ id, kind, label, title, url, urlLabel, memo, by, area, price, trip }: Props) {
  const located = kind === "place" || kind === "food";
  const tripLabel = kind === "place" ? (trip ? " · ✈️ 여행" : " · 💕 데이트") : "";
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // "수정"을 누른 순간의 값. 고친 칸만 저장해서, 그 사이 상대가 고친 다른 칸을 되돌리지 않아요.
  const now = { title, url: url ?? "", memo: memo ?? "", area: area ?? "", price: price ? String(price) : "", trip: String(trip) };
  const [base, setBase] = useState(now);
  const [priceSel, setPriceSel] = useState(now.price);
  const [tripSel, setTripSel] = useState(now.trip);
  const startEdit = () => {
    setBase(now);
    setPriceSel(now.price);
    setTripSel(now.trip);
    setEditing(true);
  };

  if (editing) {
    return (
      <Card>
        <SafeForm
          action={async (fd) => {
            setError(null);
            const res = await updateWish(fd);
            if (res?.gone) setError("그사이 이 위시가 지워져서 수정할 수 없어요.");
            else setEditing(false);
          }}
          errorText="수정하지 못했어요. 적은 건 그대로 있어요. 잠시 뒤 다시 눌러 주세요."
          className="flex flex-col gap-2"
        >
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="base_title" value={base.title} />
          <input type="hidden" name="base_url" value={base.url} />
          <input type="hidden" name="base_memo" value={base.memo} />
          <p className="px-1 text-sm font-semibold text-stone-600">이름</p>
          <input name="title" required maxLength={100} defaultValue={base.title} className={inputClass} />
          <p className="mt-1 px-1 text-sm font-semibold text-stone-600">링크</p>
          <input name="url" maxLength={2000} inputMode="url" autoCapitalize="off" defaultValue={base.url} placeholder="인스타·지도 링크 (선택)" className={inputClass} />
          <p className="mt-1 px-1 text-sm font-semibold text-stone-600">메모</p>
          <textarea name="memo" rows={1} ref={grow} onInput={(e) => grow(e.currentTarget)} maxLength={500} defaultValue={base.memo} placeholder="주소, 메뉴, 기간 등 (선택)" className={cx(inputClass, "field-sizing-content resize-none")} />
          {kind === "place" && (
            <>
              <input type="hidden" name="base_trip" value={base.trip} />
              <input type="hidden" name="trip" value={tripSel} />
              <p className="mt-1 px-1 text-sm font-semibold text-stone-600">종류</p>
              <div className="grid grid-cols-2 gap-1 rounded-full bg-brand-50/70 p-1">
                {["false", "true"].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTripSel(v)}
                    className={cx(
                      "whitespace-nowrap rounded-full py-2 text-sm font-semibold transition",
                      tripSel === v ? "bg-white text-brand-600 shadow-soft" : "text-stone-500",
                    )}
                  >
                    {v === "true" ? "✈️ 여행" : "💕 데이트"}
                  </button>
                ))}
              </div>
            </>
          )}
          {located && (
            <>
              <input type="hidden" name="base_area" value={base.area} />
              <p className="mt-1 px-1 text-sm font-semibold text-stone-600">동네</p>
              <input name="area" maxLength={20} defaultValue={base.area} placeholder="예: 성수, 연남동 (선택)" className={inputClass} />
            </>
          )}
          {kind === "gift" && (
            <>
              <input type="hidden" name="base_price" value={base.price} />
              <input type="hidden" name="price" value={priceSel} />
              <p className="mt-1 px-1 text-sm font-semibold text-stone-600">가격대</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(PRICES).map(([k, v]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPriceSel(priceSel === k ? "" : k)}
                    className={cx(
                      "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition",
                      priceSel === k ? "bg-brand-500 text-onbrand" : "bg-brand-50 text-stone-500",
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </>
          )}
          {error && <p className="px-1 text-sm text-danger-600">{error}</p>}
          <div className="mt-2 flex gap-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={() => setEditing(false)}>
              취소
            </Button>
            <SubmitButton className="flex-1" pendingText="저장 중…">
              저장
            </SubmitButton>
          </div>
        </SafeForm>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-brand-500">
            {label}
            {tripLabel}
          </p>
          <h1 className="break-keep text-[26px] font-extrabold leading-tight tracking-tight text-stone-900">{title}</h1>
        </div>
        <Button size="sm" variant="soft" className="mt-1" onClick={startEdit}>
          <Pencil className="size-3.5" /> 수정
        </Button>
      </div>
      {(memo || url || by || area || price) && (
        <Card className="flex flex-col gap-3">
          {(area || price) && (
            <div className="flex flex-wrap gap-1.5">
              {area && <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-500">📍 {area}</span>}
              {price && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-600">💸 {PRICES[price]}</span>}
            </div>
          )}
          {memo && <p className="whitespace-pre-wrap text-[15px] leading-6 text-stone-700">{memo}</p>}
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 self-start truncate rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-600"
            >
              {kind === "place" ? <MapPin className="size-4 shrink-0" /> : <ExternalLink className="size-4 shrink-0" />}
              <span className="truncate">{urlLabel}</span>
            </a>
          )}
          {by && <p className="text-xs text-stone-400">{by}</p>}
        </Card>
      )}
    </div>
  );
}
