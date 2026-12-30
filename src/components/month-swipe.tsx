"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type PointerEvent, type ReactNode, type Ref } from "react";
import { cx } from "@/components/ui";

/** 이만큼 옆으로 가면 위아래 스크롤이 아니라 넘기기로 봐요 (px) */
const LOCK = 8;
/** 천천히 밀면 이만큼, 빠르게 튕기면 이보다 짧아도 넘어가요 */
const FAR = 56;
const FLICK = { px: 20, speed: 0.4 };

/** 화면 맨 끝에서 시작한 밀기는 휴대폰의 뒤로가기라서 건드리지 않아요 (px) */
const EDGE = 20;
/** 옆 화면과의 사이 (px). 아래 sides의 left/right와 같아야 해요 */
const GAP = 20;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** slide: 끝까지 밀고 넘어가기 (버튼으로 넘길 때). reset: 제자리로 */
export type SwipeHandle = { slide: (way: 1 | -1) => void; reset: () => void };

type Props = {
  ref?: Ref<SwipeHandle>;
  month: string;
  canPrev?: boolean;
  canNext: boolean;
  onMove: (way: 1 | -1) => void;
  /** 미는 동안 양옆에 따라 나올 화면. 있으면 끝까지 밀린 채로 다음 화면을 기다려요. */
  sides?: { prev: ReactNode; next: ReactNode };
  className?: string;
  children: ReactNode;
};

/**
 * 손가락으로 옆으로 밀어 달 넘기기. 왼쪽으로 밀면 다음 달, 오른쪽으로 밀면 이전 달이에요.
 * 위아래 스크롤은 그대로 되고, 더 넘길 수 없는 쪽은 조금만 따라왔다가 돌아가요. 마우스는 화살표 버튼을 써요.
 */
export function MonthSwipe({ ref, month, canPrev = true, canNext, onMove, sides, className, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; at: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  const came = useRef<1 | -1 | null>(null);
  const shown = useRef(month);
  const sliding = useRef(false);

  // 밀어서 넘어온 달은 민 방향을 따라 들어와요
  useLayoutEffect(() => {
    const el = box.current;
    const way = came.current;
    came.current = null;
    // 떠났던 화면이 다시 보일 때는 달이 그대로라서 움직이지 않아요
    const same = shown.current === month;
    shown.current = month;
    if (!el || !way || same) return;
    el.style.transform = "";
    if (!calm()) el.animate([{ transform: `translateX(${way * 40}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "ease-out" });
  }, [month]);

  // 옆으로 미는 동안 브라우저가 스크롤로 보지 않게 해요. 안 막으면 튕긴 뒤 잠깐 동안 화살표나 날짜를 눌러도 크롬이 무시해요.
  useEffect(() => {
    const el = box.current;
    const hold = (e: TouchEvent) => {
      if (drag.current?.on && e.cancelable) e.preventDefault();
    };
    el?.addEventListener("touchmove", hold, { passive: false });
    return () => el?.removeEventListener("touchmove", hold);
  }, []);

  // 옆 화면은 미는 동안만 켜요. 넘어간 화면은 맨 위부터 보이니, 내려 본 만큼 내려서 놓으면 자리가 딱 맞아요.
  const showSides = () => {
    const el = box.current;
    if (!el || !sides) return;
    el.style.setProperty("--side-top", `${window.scrollY}px`);
    el.dataset.moving = "1";
  };
  const reset = () => {
    const el = box.current;
    sliding.current = false;
    if (!el) return;
    el.style.transform = "";
    delete el.dataset.moving;
  };
  const slide = async (way: 1 | -1) => {
    const el = box.current;
    if (!el || sliding.current) return;
    sliding.current = true;
    if (!calm()) {
      showSides();
      const from = el.style.transform || "none";
      const to = `translateX(${-way * (el.offsetWidth + GAP)}px)`;
      el.style.transform = to;
      await el.animate([{ transform: from }, { transform: to }], { duration: 200, easing: "ease-out" }).finished.catch(() => {});
      // 그사이 다른 화면으로 갔으면 넘기지 않아요
      if (!sliding.current) return;
    }
    onMove(way);
  };
  useImperativeHandle(ref, () => ({ slide, reset }));
  // 화면을 떠나면 제자리로. 떠난 화면은 남아 있다가 뒤로 오면 다시 보여요.
  useLayoutEffect(() => {
    const el = box.current;
    return () => {
      sliding.current = false;
      if (!el) return;
      el.style.transform = "";
      delete el.dataset.moving;
    };
  }, []);

  const back = () => {
    const el = box.current;
    if (!el) return;
    const from = el.style.transform;
    el.style.transform = "";
    const done = () => {
      if (!drag.current?.on && !sliding.current) delete el.dataset.moving;
    };
    if (from && !calm()) el.animate([{ transform: from }, { transform: "none" }], { duration: 180, easing: "ease-out" }).finished.then(done, done);
    else done();
  };

  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !box.current) return;
    const dx = e.clientX - d.x;
    if (!d.on) {
      const dy = Math.abs(e.clientY - d.y);
      if (Math.max(Math.abs(dx), dy) < LOCK) return;
      if (Math.abs(dx) <= dy) {
        drag.current = null;
        return;
      }
      d.on = true;
      swiped.current = true;
      showSides();
    }
    box.current.style.transform = `translateX(${(dx < 0 ? canNext : canPrev) ? dx : dx / 5}px)`;
  };

  const end = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.on) return;
    const dx = e.clientX - d.x;
    const far = Math.abs(dx);
    const enough = far >= FAR || (far >= FLICK.px && far / Math.max(1, e.timeStamp - d.at) >= FLICK.speed);
    const way = dx < 0 ? 1 : -1;
    if (!enough || !(way === 1 ? canNext : canPrev)) return back();
    if (sides) return void slide(way);
    came.current = way;
    onMove(way);
    // 새 달을 불러오는 데 시간이 걸리면 밀린 채로 두지 않고 제자리에서 기다려요
    requestAnimationFrame(() => came.current && back());
  };

  return (
    // 카드 양 끝까지 밀려 보이게 넓히고, 넘친 부분은 가려요
    <div
      // 이쪽으로는 여기가 넘어가니 하단 메뉴는 넘어가지 않아요 (tab-swipe.tsx)
      data-swipe={cx(canPrev && "prev", canNext && "next")}
      className={cx("touch-pan-y overflow-x-clip", sides ? "-mx-5 px-5 md:-mx-8 md:px-8" : "-mx-3 px-3")}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        swiped.current = false;
        if (sliding.current) return;
        // 글을 쓰는 칸에서는 커서를 옮기는 중일 수 있어요. 위에 뜬 창에서 온 것도 밀기가 아니에요.
        const at = e.target as Element;
        if (at.closest("input, textarea, select") || !e.currentTarget.contains(at)) return;
        if (e.clientX < EDGE || e.clientX > window.innerWidth - EDGE) return;
        drag.current = e.pointerType === "mouse" ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, on: false };
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={(e) => {
        if (drag.current?.id !== e.pointerId) return;
        drag.current = null;
        back();
      }}
      // 밀다가 놓은 것은 날짜를 누른 것으로 치지 않아요
      onClickCapture={(e) => {
        if (!swiped.current) return;
        swiped.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div ref={box} className={cx(className, sides && "group/swipe relative")}>
        {children}
        {sides?.prev && <Side className="right-[calc(100%+20px)]">{sides.prev}</Side>}
        {sides?.next && <Side className="left-[calc(100%+20px)]">{sides.next}</Side>}
      </div>
    </div>
  );
}

/** 옆 화면. 보이는 만큼만 그려서 화면 길이가 늘어나지 않아요. */
function Side({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div aria-hidden inert className={cx("pointer-events-none absolute top-[var(--side-top)] hidden h-dvh w-full overflow-y-clip group-data-[moving]/swipe:block", className)}>
      {children}
    </div>
  );
}
