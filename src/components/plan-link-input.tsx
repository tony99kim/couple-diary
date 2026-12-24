"use client";

import { useEffect, useRef, useState } from "react";
import { Link2, X } from "lucide-react";
import { linkTitle } from "@/app/actions";
import { inputClass } from "@/components/ui";
import { linkName } from "@/lib/link-label";
import { PLAN_MAX, foldShared, splitLink } from "@/lib/plan";

export type Linked = { name: string; url: string };

/** 가게 이름을 알려 주는 링크인지. 인스타는 이름을 알려 주지 않아요. */
export const canFindName = (url: string) => /^https?:\/\/([\w-]+\.)*(naver\.me|naver\.com)\//i.test(url);
export const findName = (url: string) => linkTitle(url).catch(() => "");

/** 이름을 적는 칸. 네이버 지도나 인스타 링크를 붙여넣으면 링크는 따로 달리고, 이름이 비어 있으면 찾아 채워요. */
export function LinkInput({ value, onChange, id, label, placeholder, max }: { value: Linked; onChange: (v: Linked) => void; id?: string; label?: string; placeholder: string; max: number }) {
  const [finding, setFinding] = useState(false);
  const [long, setLong] = useState(false);
  // 이름을 찾는 동안 직접 적거나 링크를 지웠으면 덮어쓰지 않게, 마지막 값을 봐요
  const now = useRef({ value, onChange });
  useEffect(() => {
    now.current = { value, onChange };
  });

  const take = (raw: string, kept = "") => {
    const { text, url } = splitLink(foldShared(raw));
    if (!url) return false;
    setLong(url.length > PLAN_MAX.link);
    if (url.length > PLAN_MAX.link) return true;
    const name = (kept || text).slice(0, max);
    onChange({ name, url });
    if (!name && canFindName(url)) {
      setFinding(true);
      findName(url).then((found) => {
        setFinding(false);
        const last = now.current;
        if (found && last.value.url === url && !last.value.name.trim()) last.onChange({ name: found.slice(0, max), url });
      });
    }
    return true;
  };

  return (
    <div className="flex flex-col gap-1.5">
      <input
        id={id}
        aria-label={label}
        value={value.name}
        maxLength={max + PLAN_MAX.link}
        placeholder={finding ? "가게 이름 찾는 중…" : value.url ? `이름 (비우면 “${linkName(value.url)}”)` : placeholder}
        onPaste={(e) => {
          if (take(e.clipboardData.getData("text"), value.name.trim())) e.preventDefault();
        }}
        onChange={(e) => {
          const text = e.target.value;
          // 휴대폰 키보드의 클립보드로 넣으면 붙여넣기 이벤트가 안 와서, 한꺼번에 들어온 글도 확인해요
          if (text.length - value.name.length > 8 && take(text)) return;
          onChange({ ...value, name: /https?:/i.test(text) ? text : text.slice(0, max) });
        }}
        onBlur={() => take(value.name)}
        className={inputClass}
      />
      {long && <p className="px-1 text-xs font-semibold text-brand-600">링크가 너무 길어요. 공유하기로 복사한 짧은 링크를 넣어 주세요.</p>}
      {value.url && (
        <span className="flex max-w-full items-center gap-1 self-start rounded-full bg-brand-50 pl-3 text-[13px] font-semibold text-brand-600">
          <Link2 className="size-3.5 shrink-0" />
          <span className="truncate">{linkName(value.url)}</span>
          <button type="button" aria-label="링크 빼기" onClick={() => onChange({ ...value, url: "" })} className="flex size-8 items-center justify-center rounded-full active:bg-brand-100">
            <X className="size-3.5" />
          </button>
        </span>
      )}
    </div>
  );
}

/** 후보 장소들. 한 곳을 적으면 다음 칸이 생겨요. */
export function PickInputs({ value, onChange }: { value: Linked[]; onChange: (v: Linked[]) => void }) {
  const full = value.length > 0 && value.every((p) => p.name || p.url) ? [...value, { name: "", url: "" }] : value.length > 0 ? value : [{ name: "", url: "" }];
  return (
    <div className="flex flex-col gap-2">
      {full.slice(0, PLAN_MAX.picks).map((p, n) => (
        <LinkInput
          key={n}
          id={n === 0 ? "item-picks" : undefined}
          label={n === 0 ? undefined : `후보 장소 ${n + 1}`}
          value={p}
          max={PLAN_MAX.pick * 3} // "가게1 / 가게2"처럼 한 칸에 적어도 되게
          placeholder={n === 0 ? "가게 이름이나 네이버·인스타 링크" : "다른 후보 (선택)"}
          onChange={(v) => onChange(full.map((o, i) => (i === n ? v : o)))}
        />
      ))}
    </div>
  );
}
