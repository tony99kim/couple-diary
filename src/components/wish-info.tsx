"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Link2, Pencil, PencilLine } from "lucide-react";
import { updateWish } from "@/app/actions";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { grow } from "@/lib/grow";
import { PRICES, type PriceTier, type WishKindMeta } from "@/lib/wish";

type Props = {
  id: string;
  /** 분류가 없으면 null (이름, 링크, 메모만 보여요) */
  meta: WishKindMeta | null;
  title: string;
  url: string | null;
  memo: string | null;
  /** 제목 아래 한 줄: 누가 넣었는지, 상대가 ♥를 눌렀는지 */
  by: string | null;
  liked: string | null;
  area: string | null;
  price: PriceTier | null;
  trip: boolean;
  /** 수정 화면 맨 아래의 삭제 버튼 */
  remove: ReactNode;
  /** 제목 아래의 나머지 화면 */
  children: ReactNode;
};

type Field = "memo" | "url";
const WishEditContext = createContext<(focus: Field | null) => void>(() => {});

/** 위시 자세히 보기: 제목 줄. "수정"을 누르면 이름·링크·메모를 고치거나 지워요 */
export function WishInfo({ id, meta, title, url, memo, by, liked, area, price, trip, remove, children }: Props) {
  const tripLabel = meta?.trip ? (trip ? " · ✈️ 여행" : " · 💕 데이트") : "";
  const [editing, setEditing] = useState(false);
  const [focus, setFocus] = useState<Field | null>(null);
  const [error, setError] = useState<string | null>(null);
  // "수정"을 누른 순간의 값. 고친 칸만 저장해서, 그 사이 상대가 고친 다른 칸을 되돌리지 않아요.
  const now = { title, url: url ?? "", memo: memo ?? "", area: area ?? "", price: price ? String(price) : "", trip: String(trip) };
  const [base, setBase] = useState(now);
  const [priceSel, setPriceSel] = useState(now.price);
  const [tripSel, setTripSel] = useState(now.trip);
  const startEdit = (on: Field | null) => {
    setFocus(on);
    setBase(now);
    setPriceSel(now.price);
    setTripSel(now.trip);
    setEditing(true);
  };

  return (
    <WishEditContext value={startEdit}>
      {editing ? (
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
            <input name="url" autoFocus={focus === "url"} maxLength={2000} inputMode="url" autoCapitalize="off" defaultValue={base.url} placeholder={meta?.area ? "인스타·지도 링크 (선택)" : "링크 (선택)"} className={inputClass} />
            <p className="mt-1 px-1 text-sm font-semibold text-stone-600">메모</p>
            <textarea name="memo" autoFocus={focus === "memo"} rows={1} ref={grow} onInput={(e) => grow(e.currentTarget)} maxLength={500} defaultValue={base.memo} placeholder={meta?.area ? "주소, 메뉴, 기간 등 (선택)" : "메모 (선택)"} className={cx(inputClass, "field-sizing-content resize-none")} />
            {meta?.trip && (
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
            {meta?.area && (
              <>
                <input type="hidden" name="base_area" value={base.area} />
                <p className="mt-1 px-1 text-sm font-semibold text-stone-600">동네</p>
                <input name="area" maxLength={20} defaultValue={base.area} placeholder="예: 성수, 연남동 (선택)" className={inputClass} />
              </>
            )}
            {meta?.price && (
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
          <div className="mt-5 border-t border-brand-100/60 pt-4">{remove}</div>
        </Card>
      ) : (
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-brand-500">
              {meta && `${meta.emoji} ${meta.label}`}
              {tripLabel}
            </p>
            <h1 className="break-keep text-[26px] font-extrabold leading-tight tracking-tight text-stone-900">{title}</h1>
            {(liked || by) && (
              <p className="mt-1.5 break-keep text-[13px] leading-5 text-stone-500">
                {liked && <span className="font-semibold text-brand-600">{liked}</span>}
                {liked && by && " · "}
                {by}
              </p>
            )}
          </div>
          <Button size="sm" variant="soft" className="mt-1" onClick={() => startEdit(null)}>
            <Pencil className="size-3.5" /> 수정
          </Button>
        </div>
      )}
      {/* 수정하는 동안에는 가려만 둬요. 쓰던 후기와 올리던 사진은 그대로 있어요. */}
      <div className={editing ? "hidden" : "contents"}>{children}</div>
    </WishEditContext>
  );
}

/** 비어 있는 칸을 바로 채우는 버튼. 누르면 그 칸부터 적을 수 있게 수정 화면이 열려요. */
export function WishFill({ field }: { field: "memo" | "url" }) {
  const startEdit = useContext(WishEditContext);
  const Icon = field === "memo" ? PencilLine : Link2;
  return (
    <button
      type="button"
      onClick={() => startEdit(field)}
      className="flex items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-brand-200 px-3 py-3.5 text-sm font-semibold text-brand-600 transition active:scale-[0.98] active:bg-brand-50"
    >
      <Icon className="size-4 shrink-0" /> {field === "memo" ? "메모 적기" : "링크 넣기"}
    </button>
  );
}
