"use client";

import { useEffect, useRef, useState } from "react";
import { Link2, X } from "lucide-react";
import { linkTitle } from "@/app/actions";
import { inputClass } from "@/components/ui";
import { PLAN_MAX, asLink, foldShared, splitLink } from "@/lib/plan";

export type Linked = { name: string; url: string };

/** 가게 이름을 알려 주는 링크인지. 인스타는 이름을 알려 주지 않아요. */
export const canFindName = (url: string) => /^https?:\/\/([\w-]+\.)*(naver\.me|naver\.com)\//i.test(url);
export const findName = (url: string) => linkTitle(url).catch(() => "");

type Props = {
  value: Linked;
  onChange: (v: Linked) => void;
  id?: string;
  /** 화면 읽기용 이름 ("후보 장소 2") */
  label: string;
  placeholder: string;
  max: number;
};

/**
 * 보이는 이름과 링크를 한 묶음으로 적는 칸.
 * 지도 앱의 공유 글은 어느 칸에 붙여넣어도 이름과 링크로 나눠 담고, 이름이 비어 있으면 찾아 채워요.
 */
export function LinkInput({ value, onChange, id, label, placeholder, max }: Props) {
  const [finding, setFinding] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // 이름을 찾는 동안 직접 적거나 링크를 바꿨으면 덮어쓰지 않게, 마지막 값을 봐요
  const now = useRef({ value, onChange });
  useEffect(() => {
    now.current = { value, onChange };
  });

  /** 붙여넣은 글에서 링크와 이름을 나눠 담아요. 이미 적은 이름은 그대로 둬요. */
  const take = (raw: string, kept: string) => {
    const { text, url } = splitLink(foldShared(raw));
    if (!url) return false;
    const name = (kept.trim() || text).slice(0, max);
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
  // 휴대폰 키보드의 클립보드로 넣으면 붙여넣기 이벤트가 안 와서, 한꺼번에 들어온 글도 확인해요
  const pasted = (next: string, before: string) => next.length - before.length > 8;

  const pasteCopied = async () => {
    setNote(null);
    try {
      if (!take(await navigator.clipboard.readText(), value.name)) setNote("복사한 링크가 없어요.");
    } catch {
      setNote("붙여넣기를 허용해 주세요. 링크 칸을 길게 눌러 붙여넣어도 돼요.");
    }
  };
  const wrong = value.url.trim() && !asLink(value.url) ? (value.url.length > PLAN_MAX.link ? "링크가 너무 길어요. 공유하기로 복사한 짧은 링크를 넣어 주세요." : "링크 주소가 아니라서 저장되지 않아요.") : null;

  return (
    <div className="flex flex-col gap-1.5">
      <input
        id={id}
        aria-label={`${label} 이름`}
        value={value.name}
        maxLength={max + PLAN_MAX.link}
        placeholder={finding ? "가게 이름 찾는 중…" : placeholder}
        onPaste={(e) => {
          if (take(e.clipboardData.getData("text"), value.name)) e.preventDefault();
        }}
        onChange={(e) => {
          const text = e.target.value;
          if (pasted(text, value.name) && take(text, "")) return;
          onChange({ ...value, name: /https?:/i.test(text) ? text : text.slice(0, max) });
        }}
        onBlur={() => take(value.name, "")}
        className={inputClass}
      />
      <div className="flex items-center gap-2 rounded-2xl bg-brand-50/60 pl-3.5 pr-1.5 ring-1 ring-brand-100 focus-within:ring-2 focus-within:ring-brand-300">
        <Link2 aria-hidden className="size-4 shrink-0 text-brand-500" />
        <input
          aria-label={`${label} 링크`}
          value={value.url}
          inputMode="url"
          autoCapitalize="off"
          autoComplete="off"
          maxLength={2000}
          placeholder="네이버·인스타 링크 (선택)"
          onPaste={(e) => {
            if (take(e.clipboardData.getData("text"), value.name)) e.preventDefault();
          }}
          onChange={(e) => {
            setNote(null);
            const text = e.target.value;
            if (pasted(text, value.url) && take(text, value.name)) return;
            onChange({ ...value, url: text });
          }}
          onBlur={() => value.url && !value.name.trim() && !finding && take(asLink(value.url), "")}
          className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-stone-600 outline-none placeholder:text-stone-400"
        />
        {value.url ? (
          <button type="button" aria-label="링크 빼기" onClick={() => onChange({ ...value, url: "" })} className="flex size-8 shrink-0 items-center justify-center rounded-full text-stone-500 active:bg-brand-100">
            <X className="size-4" />
          </button>
        ) : (
          <button type="button" onClick={pasteCopied} className="shrink-0 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-brand-600 active:bg-brand-100">
            붙여넣기
          </button>
        )}
      </div>
      {(note ?? wrong) && <p className="px-1 text-xs font-semibold text-brand-600">{note ?? wrong}</p>}
    </div>
  );
}

/** 후보 장소들. 한 곳을 적으면 다음 칸이 생겨요. */
export function PickInputs({ value, onChange }: { value: Linked[]; onChange: (v: Linked[]) => void }) {
  const full = value.every((p) => p.name || p.url) ? [...value, { name: "", url: "" }] : value;
  return (
    <div className="flex flex-col gap-2">
      {full.slice(0, PLAN_MAX.picks).map((p, n) => (
        <div key={n} className="rounded-[20px] bg-stone-50 p-2">
          <LinkInput
            id={n === 0 ? "item-picks" : undefined}
            label={`후보 장소 ${n + 1}`}
            value={p}
            max={PLAN_MAX.pick * 3} // "가게1 / 가게2"처럼 한 칸에 적어도 되게
            placeholder={n === 0 ? "보이는 이름 (예: 가게 이름)" : "다른 후보 이름 (선택)"}
            onChange={(v) => onChange(full.map((o, i) => (i === n ? v : o)))}
          />
        </div>
      ))}
    </div>
  );
}
