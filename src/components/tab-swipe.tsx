"use client";

import { useEffect, useLayoutEffect, useRef, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { TABS } from "@/lib/tabs";
import { leaveOrAsk } from "@/lib/leave-guard";

/** 밀기로 보는 기준은 달 넘기기(month-swipe.tsx)와 같아요 */
const LOCK = 8;
const FLICK = { px: 30, speed: 0.4 };
const EDGE = 20;
/** 실수로 메뉴가 바뀌지 않게 달 넘기기보다 조금 더 밀어야 해요 */
const FAR = 80;
/** 이보다 오래 누르고 있다가 움직이면 꾹 눌러 끄는 중이에요 (노트 순서 바꾸기) */
const HOLD_MS = 250;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 옆으로 움직이는 줄(분류, 사진)은 그 줄이 움직여요 */
function inScroller(from: Element, main: Element) {
  for (let el: Element | null = from; el && el !== main; el = el.parentElement)
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  return false;
}

/**
 * 하단 메뉴 다섯 화면에서 옆으로 밀면 옆 메뉴로 가요. 왼쪽으로 밀면 오른쪽 메뉴예요.
 * 달력처럼 자기가 넘어가는 곳([data-swipe-next/prev])은 그쪽이 먼저고, 더 넘길 달이 없을 때만 메뉴가 넘어가요.
 * 고르던 것이 사라지는 화면([data-no-turn])에서는 안 넘어가요.
 */
export function TabSwipe() {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  const came = useRef<1 | -1 | null>(null);

  useEffect(() => {
    const main = document.querySelector("main");
    const at = TABS.findIndex((t) => t.href === pathname);
    if (!main || at < 0) return;
    let d: { id: number; x: number; y: number; t: number; on: boolean; from: Element } | null = null;

    // transform을 쓰면 안에 있는 fixed 버튼(노트의 +)이 따라 움직여서 left로 밀어요
    const put = (px: number) => {
      main.style.left = px ? `${px}px` : "";
    };
    const back = () => {
      const from = main.style.left;
      put(0);
      if (from && !calm()) main.animate([{ left: from }, { left: "0px" }], { duration: 180, easing: "ease-out" });
    };
    const drop = () => {
      if (d?.on) back();
      d = null;
    };

    const down = (e: TouchEvent) => {
      if (e.touches.length > 1) return drop();
      const p = e.touches[0];
      const from = e.target as Element;
      d = null;
      if (p.clientX < EDGE || p.clientX > window.innerWidth - EDGE) return;
      if (from.closest("input, textarea, select") || main.querySelector("[data-no-turn]") || inScroller(from, main)) return;
      d = { id: p.identifier, x: p.clientX, y: p.clientY, t: e.timeStamp, on: false, from };
    };
    const move = (e: TouchEvent) => {
      const p = d && [...e.touches].find((t) => t.identifier === d!.id);
      if (!d || !p) return;
      const dx = p.clientX - d.x;
      const way = dx < 0 ? 1 : -1;
      if (!d.on) {
        const dy = Math.abs(p.clientY - d.y);
        if (Math.max(Math.abs(dx), dy) < LOCK) return;
        const own = d.from.closest<HTMLElement>("[data-swipe]");
        if (Math.abs(dx) <= dy || e.timeStamp - d.t > HOLD_MS || own?.dataset.swipe?.includes(way === 1 ? "next" : "prev")) {
          d = null;
          return;
        }
        d.on = true;
      }
      if (e.cancelable) e.preventDefault();
      put(TABS[at + way] ? dx : dx / 5);
    };
    const up = (e: TouchEvent) => {
      const p = d && [...e.changedTouches].find((t) => t.identifier === d!.id);
      if (!d || !p) return;
      const { on, x, t, from } = d;
      d = null;
      if (!on) return;
      const dx = p.clientX - x;
      const far = Math.abs(dx);
      const way = dx < 0 ? 1 : -1;
      const next = TABS[at + way];
      const own = from.closest<HTMLElement>("[data-swipe]");
      const enough = far >= FAR || (far >= FLICK.px && far / Math.max(1, e.timeStamp - t) >= FLICK.speed);
      back();
      if (!enough || !next || own?.dataset.swipe?.includes(way === 1 ? "next" : "prev")) return;
      leaveOrAsk(() => {
        came.current = way;
        start(() => router.push(next.href));
      });
    };

    main.addEventListener("touchstart", down, { passive: true });
    main.addEventListener("touchmove", move, { passive: false });
    main.addEventListener("touchend", up);
    main.addEventListener("touchcancel", drop);
    return () => {
      main.removeEventListener("touchstart", down);
      main.removeEventListener("touchmove", move);
      main.removeEventListener("touchend", up);
      main.removeEventListener("touchcancel", drop);
      put(0);
    };
  }, [pathname, router]);

  // 새 화면을 불러오는 동안은 흐리게, 오면 민 방향을 따라 들어와요
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main || !pending) return;
    main.style.opacity = "0.5";
    return () => {
      main.style.opacity = "";
    };
  }, [pending]);
  useLayoutEffect(() => {
    const way = came.current;
    came.current = null;
    if (!way || calm()) return;
    document.querySelector("main")?.animate([{ left: `${way * 40}%`, opacity: 0 }, { left: "0px", opacity: 1 }], { duration: 220, easing: "ease-out" });
  }, [pathname]);

  return null;
}
