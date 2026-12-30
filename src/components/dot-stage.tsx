"use client";

import { useEffect, useRef, useState } from "react";
import { lookOf, seasonOf, hasGlasses, skinOf, type Dot, type Move, type Season } from "@/lib/dot";
import { STAGE_H, drawDot, drawScene, isDark } from "@/lib/dot-draw";
import { useMyLook } from "@/lib/my-look";
import type { Outfit } from "@/lib/special";
import { todayKST } from "@/lib/time";
import { cx } from "@/components/ui";

const SPEED: Record<Move, number> = { walk: 11, slow: 5, run: 22, hop: 13, dizzy: 8, stay: 0 }; // 1초에 몇 칸
const TAP_MS = 1500;
/** 톡 누르면 0.5초씩 두 번 폴짝. 100일 편지에서 하트를 눌렀을 때와 같은 움직임이에요 */
const HOP_MS = 500;
const HOP_H = 6;
const hopAt = (ms: number) => {
  if (ms >= HOP_MS * 2) return 0;
  const p = (ms % HOP_MS) / HOP_MS;
  return Math.round(HOP_H * (p < 0.4 ? Math.sin((p / 0.4) * (Math.PI / 2)) : Math.cos(((p - 0.4) / 0.6) * (Math.PI / 2))));
};
/** 한쪽을 누르면 화면의 다른 캐릭터도 살짝 뒤따라 뛰어요 */
const HOP_EVENT = "dot-hop";
const FOLLOW_MS = 200;
const FRAME_MS = 40;
/** 유행어: 6초마다 두 캐릭터가 번갈아 한마디씩 해요 */
const TURN_MS = 6000;
const SAY_MS = 4200;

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
  /** 유행어. 있으면 가끔 말풍선으로 말하고, 톡 누르면 바로 말해요 */
  lines?: string[];
  /** 두 캐릭터가 한꺼번에 말하지 않게 나누는 차례 */
  turn?: 0 | 1;
  /** 있으면 톡 눌러 인사할 수 있어요 (버튼 이름) */
  tapLabel?: string;
  className?: string;
};

/** 홈의 내 캐릭터. 방금 꾸민 모습이 화면을 새로 불러오기 전에도 보여요. asOf: 홈이 그려진 때 */
export function MyDotStage({ asOf, ...props }: Props & { asOf: number }) {
  return <DotStage {...props} dot={useMyLook(props.dot, asOf)} />;
}

/** 계절 배경 앞을 도트 친구가 걸어 다니는 칸 */
export function DotStage({ dot, emoji, px = 2, bubble, faded, outfit, lines, turn = 0, tapLabel, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const balloon = useRef<HTMLSpanElement>(null);
  const speech = useRef<HTMLSpanElement>(null);
  const tapped = useRef(0);
  const [say, setSay] = useState<string | null>(null);
  const talk = useRef({ until: 0, last: "" });
  /** 방금 한 말은 빼고 아무거나 하나 */
  const speak = (t: number) => {
    const all = now.current.lines ?? [];
    const fresh = all.filter((l) => l !== talk.current.last);
    const from = fresh.length ? fresh : all;
    if (!from.length) return;
    const line = from[Math.floor(Math.random() * from.length)];
    talk.current = { until: t + SAY_MS, last: line };
    setSay(line);
  };
  // 화면이 새로고침돼도 걷던 자리에서 이어 가게, 바뀐 값만 넘겨줘요
  const now = useRef({ dot, emoji, outfit, lines });
  useEffect(() => {
    now.current = { dot, emoji, outfit, lines };
  }, [dot, emoji, outfit, lines]);

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const c = cv?.getContext("2d");
    if (!el || !cv || !c) return;
    // 컴퓨터의 움직임 줄이기 설정(prefers-reduced-motion)은 일부러 따르지 않아요 (두 사람이 원한 것).
    // Windows에서 "애니메이션 효과"를 꺼 두면 캐릭터까지 멈춰 있었어요.
    const seed = Math.random() * 3000;
    let x = 6 + Math.random() * 30;
    let target = x;
    let wait = 400 + seed / 3;
    let dir: 1 | -1 = 1;
    let step = 0;
    let raf = 0;
    let last = performance.now();
    let turnSeen = -1;
    let follow: ReturnType<typeof setTimeout> | undefined;
    // 뛰면서 새로운 곳으로 걸어가요. 이어서 누르면 처음부터 다시 뛰어요
    const hop = () => {
      tapped.current = TAP_MS;
      const skin = skinOf(now.current.dot.sheet, now.current.dot.skin);
      if (!skin) return;
      wait = 0;
      target = 3 + Math.random() * Math.max(0, Math.ceil(el.clientWidth / px) - skin.w - 6);
    };
    const onHop = (e: Event) => {
      clearTimeout(follow);
      if ((e as CustomEvent<Element>).detail === el) hop();
      else follow = setTimeout(hop, FOLLOW_MS);
    };
    window.addEventListener(HOP_EVENT, onHop);

    const paint = (t: number, dt: number) => {
      const { dot: d, emoji: e, outfit: o } = now.current;
      const skin = skinOf(d.sheet, d.skin);
      const cols = Math.ceil(el.clientWidth / px);
      if (!skin || !cols) return;
      if (cv.width !== cols * px) {
        cv.width = cols * px;
        cv.height = STAGE_H * px;
      }
      // 유행어. 차례가 한참 지났으면 다음 차례를 기다려서 둘이 겹치지 않아요
      const round = Math.floor(t / TURN_MS);
      if (talk.current.until && t > talk.current.until) {
        talk.current.until = 0;
        setSay(null);
      }
      if (dt && round !== turnSeen && round % 2 === turn && t % TURN_MS < TURN_MS - SAY_MS) {
        turnSeen = round;
        if (!talk.current.until) speak(t);
      }
      const talking = talk.current.until > 0;
      const mood = lookOf(e);
      const look = talking && Math.floor(t / 170) % 2 ? { ...mood, mouth: "open" as const } : mood;
      const speed = SPEED[look.move];
      const max = Math.max(0, cols - skin.w - 3);
      tapped.current = Math.max(0, tapped.current - dt);
      x = Math.min(x, max);
      let walking = false;
      if (!(tapped.current && o?.bow) && speed) {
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
        ? hopAt(TAP_MS - tapped.current)
        : look.move === "hop"
          ? Math.round(Math.abs(Math.sin(t / 190)) * 4)
          : 0;
      const tilt = look.move === "dizzy" ? Math.round(Math.sin(t / 330)) : look.move === "stay" && Math.sin(t / 900) > 0.2 ? 1 : 0;
      const dark = isDark();
      const time = t + seed;
      drawScene(c, o?.scene ?? seasonNow(d.bg), cols, px, time, dark);
      const mid = drawDot(c, {
        skin, prop: d.prop, glasses: hasGlasses(skin, d.glasses), wear: o?.wear, hold: o?.hold, look, x, t: time, frame: walking ? [0, 1, 0, 2][beat] : 0, dir, lift, tilt,
        tap: tapped.current > 0, cols, rows: STAGE_H, px, dark, shadow: true,
      });
      const top = (o?.wear ? o.wear !== "hanbok" : ["santa", "beanie"].includes(d.prop)) ? 1 : 4;
      if (speech.current) {
        const wide = speech.current.offsetWidth;
        const left = Math.max(4, Math.min(el.clientWidth - wide - 4, mid * px - wide / 2));
        speech.current.style.transform = `translate(${left}px, ${top}px)`;
        speech.current.style.setProperty("--tail", `${Math.max(8, Math.min(wide - 14, mid * px - left - 3))}px`);
      }
      if (balloon.current) {
        const left = Math.max(2, Math.min(el.clientWidth - 36, mid * px - 17));
        balloon.current.style.transform = `translate(${left}px, ${top}px)`;
      }
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = t - last;
      if (dt < FRAME_MS) return;
      last = t;
      paint(t, Math.min(120, dt));
    };
    // 화면 밖으로 넘어가면 아예 멈춰서 배터리를 아껴요
    const io = new IntersectionObserver((entries) => {
      cancelAnimationFrame(raf);
      if (entries[entries.length - 1].isIntersecting) raf = requestAnimationFrame(loop);
    });
    io.observe(el);
    paint(last, 0);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(follow);
      window.removeEventListener(HOP_EVENT, onHop);
      io.disconnect();
    };
  }, [px, turn]);

  const inside = (
    <>
      <canvas ref={canvas} aria-hidden="true" className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]" />
      {say && (
        <span
          ref={speech}
          aria-hidden="true"
          className={cx(
            "absolute left-0 top-0 z-10 w-max max-w-[calc(100%-8px)] rounded-xl bg-white px-2 py-1 text-center font-bold text-stone-800 ring-1 ring-brand-100 [overflow-wrap:anywhere]",
            "after:absolute after:-bottom-[3px] after:left-[var(--tail)] after:size-1.5 after:rotate-45 after:bg-white",
            px > 2 ? "text-base" : "text-[11px] leading-[15px]",
          )}
        >
          {say}
        </span>
      )}
      {bubble && emoji && !say && (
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
            window.dispatchEvent(new CustomEvent(HOP_EVENT, { detail: box.current }));
            speak(performance.now());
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
          skin, prop: dot.prop, glasses: hasGlasses(skin, dot.glasses), look: lookOf("😊"), x: (cols - skin.w) / 2, t: 1000, frame: 0, dir: 1, lift: 0, tilt: 0,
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
