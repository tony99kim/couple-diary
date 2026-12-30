"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { blankScreen, copyScreen, fetchScreen, savedScreen } from "@/lib/tab-preview";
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
const SLIDE_MS = 200;
/** 화면을 연 뒤 이만큼 쉬었다가 옆 화면을 받아요 */
const REST_MS = 250;
/** 새 화면이 이보다 늦으면 그림을 걷고 기다려요 */
const WAIT_MS = 5_000;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 전에 본 화면은 숨은 채로 main 안에 남아 있어서, 지금 보이는 것만 찾아요 */
const visible = (main: Element, what: string) => [...main.querySelectorAll<HTMLElement>(what)].filter((el) => el.getClientRects().length > 0);

/** 옆으로 움직이는 줄(분류, 사진)은 그 줄이 움직여요 */
function inScroller(from: Element, main: Element) {
  for (let el: Element | null = from; el && el !== main; el = el.parentElement)
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  return false;
}

/**
 * 하단 메뉴 다섯 화면에서 옆으로 밀면 옆 메뉴로 가요. 왼쪽으로 밀면 오른쪽 메뉴이고, 미는 동안 그 화면이 따라 나와요.
 * 따라 나오는 것은 그림(tab-preview.ts)이라, 다 넘어가면 진짜 화면이 준비될 때까지 덮고 있다가 걷혀요.
 * 달력처럼 자기가 넘어가는 곳([data-swipe])은 그쪽이 먼저고, 더 넘길 달이 없을 때만 메뉴가 넘어가요.
 * 고르던 것이 사라지는 화면([data-no-turn])에서는 안 넘어가요.
 */
export function TabSwipe() {
  const pathname = usePathname();
  const router = useRouter();
  const [, start] = useTransition();
  const side = useRef<HTMLDivElement>(null);
  const screens = useRef(new Map<string, HTMLElement>());
  /** 이번에 켠 뒤로 본 적이 있거나 새로 받은 화면 (나머지는 지난번 것) */
  const fresh = useRef(new Set<string>());
  /** 밀고 있는 중에 그 화면이 도착하면 바로 바꿔 끼워요 */
  const swap = useRef<((href: string) => void) | null>(null);
  /** 새 화면이 준비되면 불러요 */
  const arrive = useRef<(() => void) | null>(null);

  // 로그아웃하면 이 부품이 사라지니 그림도 같이 버려요
  useEffect(() => {
    const kept = screens.current;
    const seen = fresh.current;
    return () => {
      kept.clear();
      seen.clear();
    };
  }, []);

  useEffect(() => {
    const main = document.querySelector("main");
    const panel = side.current;
    const at = TABS.findIndex((t) => t.href === pathname);
    if (!main || !panel || at < 0) return;
    let d: { id: number; x: number; y: number; t: number; on: boolean; from: Element } | null = null;
    let shown: 1 | -1 | 0 = 0;
    let going = false;
    /** main 안에 떠 있는 버튼(노트의 +). main을 transform으로 밀면 자리가 틀어져서, main은 left로 밀고 이것들은 따로 밀어요 */
    let floats: HTMLElement[] = [];

    const put = (px: number, slide = false) => {
      const how = slide && !calm() ? `${SLIDE_MS}ms ease-out` : "";
      main.style.transition = how && `left ${how}`;
      main.style.left = px ? `${px}px` : slide ? "0px" : "";
      for (const el of floats) {
        el.style.transition = how && `translate ${how}`;
        el.style.translate = px ? `${px}px` : slide ? "0px" : "";
      }
      panel.style.transition = how && `transform ${how}`;
      panel.style.transform = `translateX(${px + shown * window.innerWidth}px)`;
    };
    const show = (way: 1 | -1) => {
      if (shown === way) return;
      shown = way;
      const next = TABS[at + way];
      if (next) panel.replaceChildren(screens.current.get(next.href) ?? blankScreen(main.className, next.title, next.sub));
    };
    swap.current = (href) => {
      const screen = screens.current.get(href);
      if (shown && screen && TABS[at + shown]?.href === href) panel.replaceChildren(screen);
    };
    const clear = () => {
      shown = 0;
      put(0);
      panel.replaceChildren();
      floats = [];
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const back = () => {
      put(0, true);
      clearTimeout(timer);
      timer = setTimeout(clear, calm() ? 0 : SLIDE_MS);
    };
    const drop = () => {
      if (d?.on) back();
      d = null;
    };
    const keep = () => {
      // 다른 달이나 다른 분류를 보던 중이면, 메뉴로 올 때 나오는 화면과 달라요
      if (!window.location.search && !visible(main, "[data-loading]").length) {
        screens.current.set(pathname, copyScreen(main));
        fresh.current.add(pathname);
      }
    };

    const down = (e: TouchEvent) => {
      if (going) return;
      if (e.touches.length > 1) return drop();
      const p = e.touches[0];
      const from = e.target as Element;
      d = null;
      if (p.clientX < EDGE || p.clientX > window.innerWidth - EDGE) return;
      if (from.closest("input, textarea, select") || visible(main, "[data-no-turn]").length > 0 || inScroller(from, main)) return;
      d = { id: p.identifier, x: p.clientX, y: p.clientY, t: e.timeStamp, on: false, from };
    };
    const move = (e: TouchEvent) => {
      const p = d && [...e.touches].find((t) => t.identifier === d!.id);
      if (!d || !p) return;
      const dx = p.clientX - d.x;
      const way = dx < 0 ? 1 : -1;
      const own = d.from.closest<HTMLElement>("[data-swipe]")?.dataset.swipe?.includes(way === 1 ? "next" : "prev");
      if (!d.on) {
        const dy = Math.abs(p.clientY - d.y);
        if (Math.max(Math.abs(dx), dy) < LOCK) return;
        if (Math.abs(dx) <= dy || e.timeStamp - d.t > HOLD_MS || own) {
          d = null;
          return;
        }
        d.on = true;
        clearTimeout(timer);
        clear();
        floats = visible(main, ".fixed").filter((el) => !el.parentElement?.closest(".fixed"));
      }
      if (e.cancelable) e.preventDefault();
      if (own || !TABS[at + way]) {
        shown = 0;
        panel.replaceChildren();
        return put(own ? 0 : dx / 5);
      }
      show(way);
      put(dx);
    };
    const up = (e: TouchEvent) => {
      const p = d && [...e.changedTouches].find((t) => t.identifier === d!.id);
      if (!d || !p) return;
      const { on, x, t } = d;
      d = null;
      if (!on) return;
      const dx = p.clientX - x;
      const far = Math.abs(dx);
      const way = dx < 0 ? 1 : -1;
      const next = TABS[at + way];
      const enough = far >= FAR || (far >= FLICK.px && far / Math.max(1, e.timeStamp - t) >= FLICK.speed);
      if (!enough || !next || shown !== way) return back();
      const asked = leaveOrAsk(() => {
        keep();
        going = true;
        put(-way * window.innerWidth, true);
        clearTimeout(timer);
        timer = setTimeout(
          () => {
            arrive.current = () => {
              arrive.current = null;
              clearTimeout(timer);
              going = false;
              clear();
            };
            // 연결이 끊겨 못 넘어가도 빈 화면에 갇히지 않게
            timer = setTimeout(() => arrive.current?.(), WAIT_MS);
            start(() => router.push(next.href));
          },
          calm() ? 0 : SLIDE_MS,
        );
      });
      if (asked) back();
    };
    // 하단 메뉴를 눌러 떠날 때도 베껴 둬요
    const leave = (e: PointerEvent) => {
      if (!going && e.pointerType !== "mouse" && (e.target as Element).closest?.("nav a")) keep();
    };

    main.addEventListener("touchstart", down, { passive: true });
    main.addEventListener("touchmove", move, { passive: false });
    main.addEventListener("touchend", up);
    main.addEventListener("touchcancel", drop);
    window.addEventListener("pointerdown", leave);
    return () => {
      main.removeEventListener("touchstart", down);
      main.removeEventListener("touchmove", move);
      main.removeEventListener("touchend", up);
      main.removeEventListener("touchcancel", drop);
      window.removeEventListener("pointerdown", leave);
      // 밀어서 넘어온 새 화면은 아래에서 준비를 기다렸다가 걷어요
      if (!arrive.current) {
        clearTimeout(timer);
        clear();
      }
    };
  }, [pathname, router]);

  // 새 화면이 다 왔으면 그림을 걷어요. pathname이 바뀐 뒤에만 봐요.
  useEffect(() => {
    if (!arrive.current) return;
    let frame = requestAnimationFrame(function check() {
      const main = document.querySelector("main");
      if (main && visible(main, "[data-loading]").length) frame = requestAnimationFrame(check);
      else {
        window.scrollTo(0, 0);
        arrive.current?.();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  // 옆 화면을 미리 준비해요. 지난번 것을 바로 꺼내 두고, 새것을 받으면 바꿔요. 손가락으로 미는 기기에서만, 켤 때마다 화면당 한 번이에요.
  useEffect(() => {
    const at = TABS.findIndex((t) => t.href === pathname);
    if (at < 0 || !window.matchMedia("(pointer: coarse)").matches) return;
    const stop = new AbortController();
    const near = [TABS[at + 1], TABS[at - 1]].flatMap((t) => (t && !fresh.current.has(t.href) ? [t.href] : []));
    const put = (href: string, screen: HTMLElement | null, isNew: boolean) => {
      if (!screen || stop.signal.aborted || fresh.current.has(href)) return;
      screens.current.set(href, screen);
      if (isNew) fresh.current.add(href);
      swap.current?.(href);
    };
    for (const href of near) if (!screens.current.has(href)) savedScreen(href).then((s) => put(href, s, false), () => {});
    const timer = setTimeout(() => {
      for (const href of near) fetchScreen(href, stop.signal).then((s) => put(href, s, true), () => {});
    }, REST_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [pathname]);

  return (
    <div aria-hidden inert className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      <div ref={side} className="absolute inset-0 overflow-hidden" />
    </div>
  );
}
