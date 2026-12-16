"use client";

import { useEffect, useRef } from "react";
import { content } from "./content";
import { sprites, SPRITE_H, SPRITE_W, type SpriteFrame } from "./sprites";
import s from "./hundred.module.css";

type Who = "tae" | "ju";
const SCALE = 3; // 한 칸 = 3px
const W = SPRITE_W * SCALE;
const SPEED = 30; // 1초에 30px

function Sprite({ frames }: { frames: SpriteFrame[] }) {
  return (
    <svg
      className={s.sprite}
      viewBox={`0 0 ${SPRITE_W} ${SPRITE_H}`}
      width={W}
      height={SPRITE_H * SCALE}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {frames.map((frame, i) => (
        <g key={i} className={s[`f${i}`]}>
          {frame.map(([fill, d]) => (
            <path key={fill} fill={fill} d={d} />
          ))}
        </g>
      ))}
    </svg>
  );
}

// 태엽이와 주연이가 바닥 위를 걸어 다녀요. 누르면 말풍선이 떠요.
export default function PixelFriends({ cheer = 0 }: { cheer?: number }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<Who, HTMLDivElement | null>>({ tae: null, ju: null });
  const say = useRef<(who: Who, text?: string) => void>(() => {});

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lines = content.friends.lines;
    const state: Record<Who, { x: number; target: number; wait: number; dir: 1 | -1; step: number; bubbleUntil: number }> = {
      tae: { x: 0, target: 0, wait: 600, dir: 1, step: 0, bubbleUntil: 0 },
      ju: { x: 0, target: 0, wait: 1400, dir: -1, step: 0, bubbleUntil: 0 },
    };
    const width = () => Math.max(0, stage.clientWidth - W);
    state.tae.x = width() * 0.3;
    state.ju.x = width() * 0.62;
    state.tae.target = state.tae.x;
    state.ju.target = state.ju.x;

    const showBubble = (who: Who, text?: string) => {
      const el = refs.current[who];
      if (!el) return;
      const bubble = el.querySelector<HTMLElement>("[data-bubble]");
      if (!bubble) return;
      const pool = lines[who];
      bubble.textContent = text ?? pool[Math.floor(Math.random() * pool.length)];
      el.dataset.talk = "1";
      state[who].bubbleUntil = performance.now() + 2600;
    };
    say.current = showBubble;

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(stage);

    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (visible) {
        (Object.keys(state) as Who[]).forEach((who) => {
          const c = state[who];
          const el = refs.current[who];
          if (!el) return;
          const max = width();
          let walking = false;
          if (c.wait > 0) {
            c.wait -= dt;
            if (c.wait <= 0) {
              c.target = Math.random() * max;
              if (Math.random() < 0.35) showBubble(who);
            }
          } else if (!reduce) {
            const diff = c.target - c.x;
            if (Math.abs(diff) < 1) {
              c.wait = 1200 + Math.random() * 2600;
            } else {
              c.dir = diff > 0 ? 1 : -1;
              c.x += Math.sign(diff) * Math.min(Math.abs(diff), (SPEED * dt) / 1000);
              walking = true;
            }
          }
          c.x = Math.min(c.x, max);
          c.step = walking ? c.step + dt : 0;
          const frame = walking ? (Math.floor(c.step / 170) % 4 === 1 ? 1 : Math.floor(c.step / 170) % 4 === 3 ? 2 : 0) : 0;
          el.style.transform = `translate3d(${Math.round(c.x)}px,0,0)`;
          el.dataset.frame = String(frame);
          el.dataset.dir = c.dir === 1 ? "r" : "l";
          if (c.bubbleUntil && now > c.bubbleUntil) {
            el.dataset.talk = "0";
            c.bubbleUntil = 0;
          }
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  // 마지막 하트를 누르면 둘이 폴짝 뛰어요
  useEffect(() => {
    if (!cheer) return;
    (["tae", "ju"] as Who[]).forEach((who, i) => {
      const el = refs.current[who];
      if (!el) return;
      el.dataset.jump = "0";
      void el.offsetWidth;
      el.dataset.jump = "1";
      if (i === 0) say.current(who, "♥");
      else window.setTimeout(() => say.current(who, "♥"), 200);
    });
  }, [cheer]);

  return (
    <div ref={stageRef} className={s.stage}>
      {(["tae", "ju"] as Who[]).map((who) => (
        <div
          key={who}
          ref={(el) => {
            refs.current[who] = el;
          }}
          className={s.friend}
          onClick={() => say.current(who)}
          role="button"
          tabIndex={-1}
          aria-label={who === "tae" ? content.friends.names.tae : content.friends.names.ju}
        >
          <span className={s.bubble} data-bubble />
          <div className={s.body}>
            <Sprite frames={sprites[who]} />
          </div>
          <span className={s.shadow} />
        </div>
      ))}
    </div>
  );
}
