"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import type { CycleCardData } from "@/app/api/cycle/route";
import { Card } from "@/components/ui";

const HIDE = "cycle-intro";

/** 홈의 생리 달력 카드. 켜거나 상대가 공개하기 전에는 소개만 보여 주고, 닫으면 이 기기에서 다시 안 나와요. */
export function CycleCard() {
  const [data, setData] = useState<CycleCardData | null>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/cycle", { cache: "no-store" })
        .then((r) => (r.ok && !r.redirected ? (r.json() as Promise<CycleCardData>) : null))
        .then((d) => {
          if (!alive || !d) return;
          try {
            setHidden(!!localStorage.getItem(HIDE));
          } catch {}
          setData(d);
        })
        .catch(() => {});
    };
    load();
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  if (!data || data.state === "off" || (data.state === "new" && hidden)) return null;
  if (data.state === "new") {
    return (
      <Card className="flex items-center gap-2 py-3">
        <Link href="/cycle" className="flex min-w-0 flex-1 items-center gap-3">
          <span className="text-xl">🌷</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-stone-700">생리 달력 시작하기</span>
            <span className="block break-keep text-xs leading-5 text-stone-500">다음 생리일과 배란일을 계산해 드려요</span>
          </span>
        </Link>
        <button
          type="button"
          aria-label="달력 소개 닫기"
          onClick={() => {
            try {
              localStorage.setItem(HIDE, "1");
            } catch {}
            setHidden(true);
          }}
          className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-stone-400"
        >
          <X className="size-4" />
        </button>
      </Card>
    );
  }
  return (
    <Link href="/cycle" className="block">
      <Card className="flex items-center gap-3 py-4">
        <span className="text-2xl">🌷</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-stone-500">{data.title}</p>
          <p className="text-lg font-extrabold leading-tight text-brand-600">{data.big}</p>
          {data.sub && <p className="mt-0.5 break-keep text-xs leading-5 text-stone-500">{data.sub}</p>}
        </div>
        <ChevronRight className="size-5 text-stone-300" />
      </Card>
    </Link>
  );
}
