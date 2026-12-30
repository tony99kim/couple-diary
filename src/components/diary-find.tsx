"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Lock, Search, X } from "lucide-react";
import { findDiaries, type FoundDiary } from "@/app/actions";
import { Card, PageHeader, cx, inputClass } from "@/components/ui";
import { MAX } from "@/lib/limits";

/** 일기 화면의 제목과 찾기. 찾을 말은 주소나 기기에 남기지 않고 서버에 물어보기만 해요. */
export function DiaryFind({ children }: { children: ReactNode }) {
  // null이면 찾기 칸을 닫아 둔 거예요
  const [query, setQuery] = useState<string | null>(null);
  const [result, setResult] = useState<{ q: string; items: FoundDiary[] | null } | null>(null);
  const q = (query ?? "").trim();
  useEffect(() => {
    if (!q) return;
    let live = true;
    const t = setTimeout(async () => {
      const items = await findDiaries(q).catch(() => null);
      if (live) setResult({ q, items });
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  return (
    <>
      <PageHeader
        subtitle="서로의 하루"
        title="교환일기"
        action={
          <button
            type="button"
            aria-label="일기 찾기"
            aria-expanded={query !== null}
            onClick={() => setQuery(query === null ? "" : null)}
            className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-stone-500 active:bg-brand-50"
          >
            <Search className="size-5" />
          </button>
        }
      />
      {query !== null && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input
            autoFocus
            value={query}
            maxLength={MAX.find}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="제목과 글에서 찾기"
            aria-label="찾을 말"
            className={cx(inputClass, "!rounded-full !bg-white/90 !px-11")}
          />
          <button type="button" aria-label="찾기 닫기" onClick={() => setQuery(null)} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-stone-400">
            <X className="size-4" />
          </button>
        </div>
      )}
      {q ? <Found result={result} q={q} /> : children}
    </>
  );
}

function Found({ result, q }: { result: { q: string; items: FoundDiary[] | null } | null; q: string }) {
  const note = "py-6 text-center text-sm text-stone-400";
  // 더 적는 동안에는 바로 전 결과를 그대로 둬요
  if (!result) return <p className={note}>찾는 중…</p>;
  if (!result.items) return <p role="alert" className={note}>찾지 못했어요. 잠시 뒤 다시 적어 주세요.</p>;
  if (result.items.length === 0) return <p className={note}>{result.q === q ? "찾는 일기가 없어요" : "찾는 중…"}</p>;
  return (
    <Card className="!py-2">
      <ul className="divide-y divide-brand-100/60">
        {result.items.map((d) => (
          <li key={d.id}>
            <Link href={`/diary/${d.id}`} className="block py-3">
              <span className="flex items-center gap-1.5 text-xs text-stone-400">
                <span className="font-semibold text-stone-500">{d.by}</span> · {d.date}
                {d.private && <Lock aria-label="나만 보기" className="size-3" />}
              </span>
              {d.title && <span className="mt-0.5 block truncate font-bold text-stone-900">{d.title}</span>}
              <span className="mt-0.5 line-clamp-2 break-words text-sm leading-6 text-stone-600">{d.snippet}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
