"use client";

import { use, useEffect, useRef } from "react";
import { rabbits, sheep, type Art } from "./art";
import { content } from "./content";
import type { Friends } from "./friends";
import Px from "./px";
import s from "./newyear.module.css";

type Who = keyof typeof content.says;
type Actor = { who: Who; label: string; frames: Art[]; scale: number; speed: number; /** 돌아다니는 범위 (0~1) */ from: number; to: number };

/** 도트 친구들이 눈밭 위를 돌아다녀요. 누르면 폴짝 뛰면서 말해요. cheer가 바뀌면 다 같이 뛰어요. */
export default function Stage({ friends, morning = false, cheer = 0 }: { friends: Promise<Friends>; /** 새해 첫 아침: 한복을 입고 붉은 양도 나와요 */ morning?: boolean; cheer?: number }) {
  const { tae, ju } = use(friends)[morning ? "hanbok" : "coat"];
  // 뒤에 적을수록 앞에 그려져요. 양이 나오면 가운데를 비켜 줘요.
  const actors: Actor[] = [
    ...(morning ? [{ who: "sheep" as const, label: "붉은 양", frames: [sheep], scale: 4, speed: 12, from: 0.46, to: 0.54 }] : []),
    { who: "rabbit", label: "파란 목도리 토끼", frames: [rabbits.blue], scale: 3, speed: 34, from: 0, to: morning ? 0.05 : 0.12 },
    { who: "rabbit", label: "분홍 목도리 토끼", frames: [rabbits.pink], scale: 3, speed: 34, from: morning ? 0.95 : 0.88, to: 1 },
    { who: "tae", label: "태엽", frames: tae, scale: 3, speed: 26, from: morning ? 0.14 : 0.2, to: morning ? 0.2 : 0.44 },
    { who: "ju", label: "주연", frames: ju, scale: 3, speed: 26, from: morning ? 0.76 : 0.56, to: morning ? 0.82 : 0.8 },
  ];
  const stageRef = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLButtonElement | null)[]>([]);
  const say = useRef<(i: number, text?: string) => void>(() => {});
  const actorsRef = useRef(actors);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const list = actorsRef.current;
    const state = list.map((a, i) => ({ at: a.from + (a.to - a.from) * (i % 2 ? 0.35 : 0.65), target: 0, wait: 700 + i * 650, dir: i % 2 ? 1 : -1, step: 0, until: 0 }));

    say.current = (i, text) => {
      const el = els.current[i];
      const bubble = el?.querySelector<HTMLElement>("[data-bubble]");
      if (!el || !bubble) return;
      const pool = content.says[list[i].who];
      bubble.textContent = text ?? pool[Math.floor(Math.random() * pool.length)];
      // 화면 끝에서는 말풍선이 잘리지 않게 안쪽으로 밀어요
      const room = stage.getBoundingClientRect();
      const mid = el.getBoundingClientRect().left - room.left + el.offsetWidth / 2;
      const half = bubble.offsetWidth / 2 + 6;
      bubble.style.setProperty("--shift", `${Math.max(half - mid, 0) + Math.min(room.width - half - mid, 0)}px`);
      el.dataset.talk = "1";
      state[i].until = performance.now() + 2400;
    };

    let raf = 0;
    let last = 0;
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(stage);

    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (visible) {
        list.forEach((a, i) => {
          const el = els.current[i];
          if (!el) return;
          const c = state[i];
          const room = Math.max(1, stage.clientWidth - a.frames[0].w * a.scale);
          let walking = false;
          if (c.until > now) {
            // 말하는 동안에는 서 있어요
          } else if (c.wait > 0) {
            c.wait -= dt;
            if (c.wait <= 0) {
              c.target = a.from + Math.random() * (a.to - a.from);
              // 말풍선이 겹치지 않게 한 번에 한 명만
              if (Math.random() < 0.3 && state.every((o) => !o.until)) say.current(i);
            }
          } else {
            const diff = (c.target - c.at) * room;
            if (Math.abs(diff) < 1) c.wait = 1200 + Math.random() * 2800;
            else {
              c.dir = Math.sign(diff);
              c.at += (c.dir * Math.min(Math.abs(diff), (a.speed * dt) / 1000)) / room;
              walking = true;
            }
          }
          c.step = walking ? c.step + dt : 0;
          const beat = Math.floor(c.step / 170) % 4;
          const frame = a.frames.length < 3 ? 0 : beat === 1 ? 1 : beat === 3 ? 2 : 0;
          // 토끼는 걷지 않고 깡총깡총 뛰어요
          const hop = a.who === "rabbit" && walking ? Math.round(Math.abs(Math.sin(c.step / 130)) * 3) * a.scale : 0;
          el.style.transform = `translate3d(${Math.round(c.at * room)}px,${-hop}px,0)`;
          el.dataset.frame = String(frame);
          el.dataset.dir = c.dir > 0 ? "r" : "l";
          if (c.until && now > c.until) {
            el.dataset.talk = "0";
            c.until = 0;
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

  const jump = (i: number) => {
    const el = els.current[i];
    if (!el) return;
    el.dataset.jump = "0";
    void el.offsetWidth;
    el.dataset.jump = "1";
  };

  useEffect(() => {
    if (!cheer) return;
    actorsRef.current.forEach((a, i) => {
      jump(i);
      if (a.who === "tae" || a.who === "ju") say.current(i, "♥");
    });
  }, [cheer]);

  return (
    <div ref={stageRef} className={s.stage}>
      {actors.map((a, i) => (
        <button
          key={a.label}
          ref={(el) => {
            els.current[i] = el;
          }}
          type="button"
          className={s.friend}
          aria-label={a.label}
          onClick={() => {
            jump(i);
            say.current(i);
          }}
        >
          <span className={s.bubble} data-bubble />
          <span className={s.body}>
            {a.frames.map((art, f) => (
              <Px key={f} art={art} scale={a.scale} className={s[`f${f}`]} />
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}
