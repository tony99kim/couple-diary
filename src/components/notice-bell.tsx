"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { noticeCount } from "@/app/actions";
import { listen } from "@/lib/realtime";
import { leaveOrAsk } from "@/lib/leave-guard";
import { keepBell } from "@/lib/top-kept";

const round = "relative flex size-10 items-center justify-center rounded-full shadow-soft ring-1 ring-brand-100 backdrop-blur transition active:scale-[0.95]";
const badge = "absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-bold leading-none text-onbrand ring-2 ring-[var(--background)]";

/** 수를 아직 모를 때 보이는 지난번 수 (globals.css) */
const KeptBadge = () => <span aria-hidden className={`kept-bell ${badge}`} />;

/** 새로고침하고 종이 준비되기 전의 같은 모양 */
export function BellStill({ open = false }: { open?: boolean }) {
  return (
    <span aria-hidden className={`${round} ${open ? "bg-brand-500 text-onbrand" : "bg-white/80 text-stone-500"}`}>
      <Bell className="size-5" strokeWidth={2.2} />
      {!open && <KeptBadge />}
    </span>
  );
}

/** 우측 상단 알림 종 (자리는 top-actions.tsx): 안 읽은 알림 수를 보여주고, 누르면 알림함으로 가요. */
export function NoticeBell() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const path = query ? `${pathname}?${query}` : pathname;
  const router = useRouter();
  // null이면 아직 서버에 묻는 중이라 지난번 수를 보여 줘요
  const [count, setCount] = useState<number | null>(null);

  // 늦게 온 예전 답이 새 숫자를 덮지 않게 마지막에 물은 것만 써요
  const asked = useRef(0);
  const refresh = useCallback((path?: string) => {
    const turn = ++asked.current;
    noticeCount(path)
      .then((n) => {
        if (turn !== asked.current) return;
        setCount(n);
        keepBell(n);
      })
      .catch(() => {});
  }, []);

  // 화면을 옮기면 그 화면으로 가는 알림은 읽음으로
  useEffect(() => refresh(path), [path, refresh]);

  // 실시간 연결은 앱을 여는 동안 하나만 두고, 화면을 옮겨도 끊지 않아요
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    // 새 알림이 오면 바로 숫자를 바꿔요 (Supabase 실시간). 실시간이 끊겼을 때를 위해 5분마다 한 번 더 확인해요.
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const onNotice = () => {
      clearTimeout(debounce);
      debounce = setTimeout(onVisible, 300);
    };
    const stop = listen((supabase) => [
      supabase
        .channel(`notices-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notices" }, onNotice)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notices" }, onNotice)
        .subscribe(),
    ]);
    const timer = setInterval(onVisible, 5 * 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
      clearTimeout(debounce);
      stop();
    };
  }, [refresh]);

  const open = pathname === "/notices";
  return (
    <Link
      href="/notices"
      aria-label={count ? `알림 ${count}개` : "알림"}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        leaveOrAsk(() => {
          setCount(0);
          router.push("/notices");
        });
      }}
      className={`${round} ${open ? "bg-brand-500 text-onbrand" : "bg-white/80 text-stone-500"}`}
    >
      <Bell className="size-5" strokeWidth={2.2} />
      {count === null && !open && <KeptBadge />}
      {!!count && !open && <span className={badge}>{count > 9 ? "9+" : count}</span>}
    </Link>
  );
}
