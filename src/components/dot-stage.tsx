"use client";

import { useEffect, useRef } from "react";
import { lookOf, seasonOf, skinOf, type Dot, type Move, type Season } from "@/lib/dot";
import { STAGE_H, drawDot, drawScene, isDark } from "@/lib/dot-draw";
import type { Outfit } from "@/lib/special";
import { todayKST } from "@/lib/time";
import { cx } from "@/components/ui";

const SPEED: Record<Move, number> = { walk: 11, slow: 5, run: 22, hop: 13, dizzy: 8, stay: 0 }; // 1초에 몇 칸
const TAP_MS = 1500;
const FRAME_MS = 40;

const seasonNow = (bg: string) => (bg === "auto" ? seasonOf(todayKST()) : (bg as Season));

type Props = {
  dot: Dot;
  emoji?: string | null;
  /** 도트 한 칸의 크기(px) */
  px?: number;
  /** 머리 위 말풍선에 이모지 보이기 */
  bubble?: boolean;
  /** 오래된 마음이면 말풍선을 흐리게 */
  faded?: boolean;
  /** 특별한 날의 모습. 있으면 고른 배경과 머리 장식보다 먼저예요 (홈에서만) */
  outfit?: Outfit;
  /** 있으면 톡 눌러 인사할 수 있어요 (버튼 이름) */
  tapLabel?: string;
  className?: string;
};

/** 계절 배경 앞을 도트 친구가 걸어 다니는 칸 */
export function DotStage({ dot, emoji, px = 2, bubble, faded, outfit, tapLabel, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const balloon = useRef<HTMLSpanElement>(null);
  const tapped = useRef(0);
  // 화면이 새로고침돼도 걷던 자리에서 이어 가게, 바뀐 값만 넘겨줘요
  const now = useRef({ dot, emoji, outfit });
  useEffect(() => {
    now.current = { dot, emoji, outfit };
  }, [dot, emoji, outfit]);

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const c = cv?.getContext("2d");
    if (!el || !cv || !c) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const seed = Math.random() * 3000;
    let x = 6 + Math.random() * 30;
    let target = x;
    let wait = 400 + seed / 3;
    let dir: 1 | -1 = 1;
    let step = 0;
    let raf = 0;
    let last = performance.now();
    let visible = true;

    const paint = (t: number, dt: number) => {
      const { dot: d, emoji: e, outfit: o } = now.current;
      // 크리스마스에는 긴 생머리가 보이는 그림으로 (없으면 고른 옷 그대로)
      const skin = skinOf(d.sheet, o?.wear === "xmas" && d.sheet.some((k) => k.key === "dress") ? "dress" : d.skin);
      const cols = Math.ceil(el.clientWidth / px);
      if (!skin || !cols) return;
      if (cv.width !== cols * px) {
        cv.width = cols * px;
        cv.height = STAGE_H * px;
      }
      const look = lookOf(e);
      const speed = SPEED[look.move];
      const max = Math.max(0, cols - skin.w - 3);
      const moving = !still.matches;
      tapped.current = Math.max(0, tapped.current - dt);
      x = Math.min(x, max);
      let walking = false;
      if (moving && !tapped.current && speed) {
        if (wait > 0) {
          wait -= dt;
          if (wait <= 0) target = Math.min(max, 3 + Math.random() * Math.max(0, max - 3));
        } else {
          target = Math.min(target, max);
          const diff = target - x;
          if (Math.abs(diff) < 0.5) wait = look.move === "run" ? 250 : 900 + Math.random() * 2200;
          else {
            dir = diff > 0 ? 1 : -1;
            x += dir * Math.min(Math.abs(diff), (speed * dt) / 1000);
            walking = true;
          }
        }
      }
      step = walking ? step + dt : 0;
      const beat = Math.floor(step / (look.move === "run" ? 90 : look.move === "slow" ? 260 : 160)) % 4;
      const lift = tapped.current && o?.bow
        ? -Math.round(Math.sin((tapped.current / TAP_MS) * Math.PI) * 6)
        : tapped.current
        ? Math.round(Math.abs(Math.sin((tapped.current / TAP_MS) * Math.PI * 3)) * 4)
        : look.move === "hop" && moving
          ? Math.round(Math.abs(Math.sin(t / 190)) * 4)
          : 0;
      const tilt = !moving ? 0 : look.move === "dizzy" ? Math.round(Math.sin(t / 330)) : look.move === "stay" && Math.sin(t / 900) > 0.2 ? 1 : 0;
      const dark = isDark();
      const time = moving ? t + seed : 1000;
      drawScene(c, o?.scene ?? seasonNow(d.bg), cols, px, time, dark);
      const mid = drawDot(c, {
        skin, prop: d.prop, wear: o?.wear, hold: o?.hold, look, x, t: time, frame: walking ? [0, 1, 0, 2][beat] : 0, dir, lift, tilt,
        tap: tapped.current > 0, cols, rows: STAGE_H, px, dark, shadow: true,
      });
      if (balloon.current) {
        const left = Math.max(2, Math.min(el.clientWidth - 36, mid * px - 17));
        balloon.current.style.transform = `translate(${left}px, ${(o?.wear ? o.wear !== "hanbok" : d.prop === "santa") ? 1 : 4}px)`;
      }
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = t - last;
      if (dt < FRAME_MS) return;
      last = t;
      if (visible) paint(t, Math.min(120, dt));
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(el);
    paint(last, 0);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [px]);

  const inside = (
    <>
      <canvas ref={canvas} aria-hidden="true" className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]" />
      {bubble && emoji && (
        <span
          ref={balloon}
          className={cx(
            "absolute left-0 top-0 flex h-8 w-[34px] items-center justify-center rounded-xl bg-white text-[19px] leading-none ring-1 ring-brand-100",
            "after:absolute after:-bottom-[3px] after:left-[14px] after:size-1.5 after:rotate-45 after:bg-white",
          )}
        >
          <span className={cx(faded && "opacity-50 grayscale-[60%]")}>{emoji}</span>
        </span>
      )}
    </>
  );
  return (
    <div ref={box} style={{ height: STAGE_H * px }} className={cx("relative overflow-hidden rounded-2xl bg-brand-50", className)}>
      {tapLabel ? (
        <button
          type="button"
          aria-label={tapLabel}
          onClick={() => {
            tapped.current = TAP_MS;
          }}
          className="absolute inset-0 touch-manipulation"
        >
          {inside}
        </button>
      ) : (
        inside
      )}
    </div>
  );
}

/** 고르는 칸에 넣는 멈춘 그림. season이 있으면 풍경만, 없으면 캐릭터만 그려요. */
export function DotThumb({ dot, season, className }: { dot: Dot; season?: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cols = season ? 70 : 30;
  const rows = season ? STAGE_H : 33;
  useEffect(() => {
    const paint = () => {
      const c = canvas.current?.getContext("2d");
      const skin = skinOf(dot.sheet, dot.skin);
      if (!c || !skin) return;
      c.clearRect(0, 0, cols * 2, rows * 2);
      const dark = isDark();
      if (season) drawScene(c, seasonNow(season), cols, 2, 4000, dark);
      else
        drawDot(c, {
          skin, prop: dot.prop, look: lookOf("😊"), x: (cols - skin.w) / 2, t: 1000, frame: 0, dir: 1, lift: 0, tilt: 0,
          tap: false, cols, rows, px: 2, dark, shadow: false,
        });
    };
    paint();
    // 화면 모드를 바꾸면 다시 그려요
    const mo = new MutationObserver(paint);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", paint);
    return () => {
      mo.disconnect();
      mq.removeEventListener("change", paint);
    };
  }, [dot, season, cols, rows]);
  return <canvas ref={canvas} width={cols * 2} height={rows * 2} aria-hidden="true" className={cx("[image-rendering:pixelated]", className)} />;
}
