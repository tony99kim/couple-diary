"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { cx } from "@/components/ui";
import { leaveOrAsk } from "@/lib/leave-guard";
import { takeSiblingMove } from "@/lib/sibling-move";

function parentOf(pathname: string, from: string | null): { href: string; label: string } {
  if (pathname.startsWith("/diary/")) return { href: "/diary", label: "일기 목록" };
  if (pathname.startsWith("/mood/")) return { href: "/mood", label: "지금 내 마음은?" };
  if (pathname.startsWith("/cycle/")) return { href: "/cycle", label: "챙김 달력" };
  if (pathname.startsWith("/plan/")) return { href: "/plan", label: "일정 목록" };
  if (pathname.startsWith("/wish/")) return { href: "/wish", label: "위시리스트" };
  // 사용설명서는 ☰에서도 바로 열 수 있어서, 설정에서 들어왔을 때만 설정으로 돌아가요
  if (pathname === "/guide" && from !== "settings") return { href: "/", label: "홈" };
  if (["/guide", "/connect", "/account", "/backup", "/updates", "/feedback", "/operator"].includes(pathname)) return { href: "/settings", label: "설정" };
  return { href: "/", label: "홈" };
}

/** 앱 안에서 바로 전에 보던 화면이 있는지. 모르는 브라우저에서는 기억해 둔 것으로 봐요. */
const canGoBack = (seen: boolean) => (window as { navigation?: { canGoBack?: boolean } }).navigation?.canGoBack ?? seen;

const pill =
  "-mb-2 flex w-fit items-center gap-1 rounded-full bg-white/80 py-1.5 pl-2 pr-3.5 text-sm font-semibold text-stone-500 shadow-soft ring-1 ring-brand-100 backdrop-blur transition active:scale-[0.97]";

/** 새로고침하고 버튼이 준비되기 전의 같은 모양. 글자를 아직 모르면(label 없음) 자리만 비워 둬서 아래 내용이 밀리지 않아요. */
export function BackStill({ label }: { label?: string }) {
  return (
    <span aria-hidden className={cx(pill, !label && "invisible")}>
      <ChevronLeft className="size-5" /> {label ?? "뒤로"}
    </span>
  );
}

export function BackBar() {
  const pathname = usePathname();
  const { href, label } = parentOf(pathname, null);
  // 사용설명서는 어디서 왔는지(from)를 알아야 글자가 정해져요
  const still = pathname === "/" ? null : <BackStill label={pathname === "/guide" ? undefined : href === "/" ? "뒤로" : label} />;
  return (
    <Suspense fallback={still}>
      <BackButton />
    </Suspense>
  );
}

function BackButton() {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  const router = useRouter();
  const url = query ? `${pathname}?${query}` : pathname;
  // 바로 전에 보던 화면. 목록에서 들어왔으면 그 탭, 그 달, 보던 자리로 그대로 돌아가요.
  const now = useRef(url);
  const before = useRef<string | null>(null);
  const popped = useRef(false);
  useEffect(() => {
    const onPop = () => {
      popped.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (now.current === url) return;
    // 휴대폰 뒤로가기로 왔으면 바로 앞 기록이 목록이 아닐 수 있어서 기억하지 않아요
    // 옆 일기로 넘어간 것이면 바로 앞 기록이 그대로예요
    if (!takeSiblingMove()) before.current = popped.current ? null : now.current;
    popped.current = false;
    now.current = url;
  }, [url]);

  if (pathname === "/") return null;
  const { href, label } = parentOf(pathname, params.get("from"));
  const goBack = () => {
    // 위 화면이 홈이면 바로 전에 보던 화면으로 가요 (알림이나 링크로 바로 열었으면 갈 데가 없어서 홈으로)
    if (href === "/" && canGoBack(!!before.current)) return router.back();
    if (before.current?.split("?")[0] === href.split("?")[0]) router.back();
    // 이 화면 자리에 목록을 놓아요. 쌓아 두면 목록에서 ‘뒤로’를 눌렀을 때 이 화면으로 되돌아와요.
    else router.replace(href);
  };
  return (
    <button
      type="button"
      onClick={() => leaveOrAsk(goBack)}
      className={pill}
    >
      <ChevronLeft className="size-5" /> {href === "/" ? "뒤로" : label}
    </button>
  );
}
