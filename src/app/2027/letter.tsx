"use client";

import { Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { book, carrot, digits, heart, house, moon, paw, peek, pouch, rabbits, star, sun, type Art } from "./art";
import { content } from "./content";
import type { Friends } from "./friends";
import Px from "./px";
import Stage from "./stage";
import s from "./newyear.module.css";

type Bit = { art: Art; x: number; y: number; r: number; d: number };
const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** 자리를 정해 둔 별 (왼쪽 %, 위 %, 크기) */
const STARS = [[7, 9, 2], [16, 30, 3], [24, 14, 2], [36, 6, 3], [44, 22, 2], [55, 10, 2], [63, 34, 2], [72, 5, 2], [90, 36, 3], [94, 12, 2], [10, 52, 2], [88, 58, 2], [5, 68, 3], [95, 74, 2]];
const FLAKES = Array.from({ length: 16 }, (_, i) => ({ left: (i * 37 + 5) % 100, delay: -((i * 1.7) % 12), time: 9 + (i % 5) * 1.6, size: i % 3 ? 3 : 5 }));

/** 가운데에서 사방으로 터지는 도트 조각 */
function scatter(arts: Art[], count: number, reach: number): Bit[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = reach * (0.55 + Math.random() * 0.45);
    return { art: arts[i % arts.length], x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 20, r: (Math.random() - 0.5) * 50, d: Math.random() * 140 };
  });
}

function useBursts() {
  const [bursts, setBursts] = useState<{ id: number; bits: Bit[] }[]>([]);
  const next = useRef(0);
  const fire = (bits: Bit[]) => {
    const id = next.current++;
    setBursts((b) => [...b.slice(-3), { id, bits }]);
    window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1800);
  };
  const view = bursts.map((b) => (
    <span key={b.id} className={s.burst} aria-hidden="true">
      {b.bits.map((p, i) => (
        <span key={i} className={s.bit} style={vars({ "--x": `${p.x}px`, "--y": `${p.y}px`, "--r": `${p.r}deg`, "--d": `${p.d}ms` })}>
          <Px art={p.art} scale={p.art.w > 9 ? 2 : 3} />
        </span>
      ))}
    </span>
  ));
  return { fire, view };
}

// 글 속 ♥ 는 분홍으로
const withHeart = (text: string) => text.split("♥").map((part, i, all) => (
  <span key={i}>
    {part}
    {i < all.length - 1 && <span className={s.heartMark}>♥</span>}
  </span>
));

const Lines = ({ lines }: { lines: string[] }) => lines.map((line, i) => (
  <p key={i} className={s.line} style={vars({ "--i": i })}>
    {withHeart(line)}
  </p>
));

/** 다음 이야기로 이어지는 토끼 발자국 */
const Paws = () => (
  <div className={s.paws} aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <Px key={i} art={paw} scale={3} />
    ))}
  </div>
);

export default function Letter({ friends }: { friends: Promise<Friends> }) {
  const { intro, letter, word, home, morning } = content;
  const [opened, setOpened] = useState(false);
  const [cheer, setCheer] = useState(0);
  const [luck, setLuck] = useState(0);
  const letterRef = useRef<HTMLElement>(null);
  const fireworks = useBursts();
  const gifts = useBursts();
  const now = opened ? intro.after : intro.before;

  // 화면에 들어오면 부드럽게 나타나게 해요
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add(s.shown);
          io.unobserve(e.target);
        }),
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const press = () => {
    if (opened) {
      letterRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setOpened(true);
    setCheer((c) => c + 1);
    navigator.vibrate?.(12);
    [0, 350, 750].forEach((t) => window.setTimeout(() => fireworks.fire(scatter([star, heart], 16, 150)), t + 500));
  };

  const openPouch = () => {
    gifts.fire(scatter([heart, carrot, rabbits.blue, star, heart, rabbits.pink], 18, 150));
    setLuck((n) => n + 1);
    navigator.vibrate?.(12);
  };

  return (
    <main className={s.page}>
      <div className={s.night}>
        {/* 1. 2026년 마지막 밤 */}
        <section className={s.intro}>
          <div className={s.sky} aria-hidden="true">
            {STARS.map(([x, y, size], i) => (
              <i key={i} className={s.star} style={vars({ left: `${x}%`, top: `${y}%`, "--s": `${size}px`, "--d": `${-i * 0.6}s` })} />
            ))}
            <Px art={moon} scale={4} className={s.moon} />
            {FLAKES.map((f, i) => (
              <i key={i} className={s.flake} style={vars({ left: `${f.left}%`, "--s": `${f.size}px`, "--d": `${f.delay}s`, "--t": `${f.time}s` })} />
            ))}
          </div>
          <div className={s.introText}>
            <p className={s.eyebrow}>{now.eyebrow}</p>
            <h1 className={s.year} aria-label={opened ? "2027" : "2026"}>
              <Px art={digits["2"]} scale={11} />
              <Px art={digits["0"]} scale={11} />
              <Px art={digits["2"]} scale={11} />
              <span className={s.reel} data-open={opened}>
                <span>
                  <Px art={digits["6"]} scale={11} />
                  <Px art={digits["7"]} scale={11} />
                </span>
              </span>
              {fireworks.view}
            </h1>
            <p className={s.introMsg} aria-live="polite">
              {now.message}
            </p>
            <button type="button" className={s.openBtn} onClick={press}>
              {now.button}
            </button>
          </div>
          <div className={`${s.snowfield} ${s.nightSnow}`}>
            <Suspense fallback={<div className={s.stage} />}>
              <Stage friends={friends} cheer={cheer} />
            </Suspense>
          </div>
        </section>

        {/* 2. 고마웠던 2026년 */}
        <section ref={letterRef} className={s.section}>
          <div className={s.paperWrap} data-reveal>
            <Px art={peek} scale={4} className={s.peek} />
            <article className={s.paper}>
              <h2 className={s.to}>{letter.to}</h2>
              <Lines lines={letter.lines} />
              <p className={`${s.line} ${s.from}`} style={vars({ "--i": letter.lines.length })}>
                {letter.from}
              </p>
            </article>
          </div>
        </section>
        <Paws />

        {/* 3. 올해의 말씀 */}
        <section className={s.section} data-reveal>
          <Px art={book} scale={5} className={s.book} />
          <h2 className={s.heading}>{word.title}</h2>
          {word.verse && (
            <blockquote className={s.verse}>
              {word.verse.text.map((t, i) => (
                <p key={i}>{t}</p>
              ))}
              <cite>{word.verse.from}</cite>
            </blockquote>
          )}
          <div className={s.words}>
            <Lines lines={word.lines} />
          </div>
        </section>
        <Paws />

        {/* 4. 집에서 보내는 새해 */}
        <section className={`${s.section} ${s.homeSection}`} data-reveal>
          <h2 className={s.heading}>{home.title}</h2>
          <div className={s.words}>
            <Lines lines={home.lines} />
          </div>
          <div className={s.yard} aria-hidden="true">
            <i className={s.smoke} />
            <i className={s.smoke} />
            <i className={s.smoke} />
            <Px art={house} scale={7} />
            <div className={s.family}>
              <Px art={rabbits.brown} scale={3} />
              <Px art={rabbits.pink} scale={2} />
              <Px art={rabbits.gray} scale={3} />
            </div>
          </div>
        </section>
      </div>

      {/* 5. 2027년 첫 아침 */}
      <section className={s.morning}>
        <div data-reveal>
          <h2 className={s.wish}>
            {morning.title.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </h2>
          <p className={s.wishMsg}>{withHeart(morning.message)}</p>
        </div>
        <div className={s.pouchWrap}>
          <button key={luck} type="button" className={s.pouch} data-pressed={luck > 0} onClick={openPouch} aria-label="복주머니 열기">
            <Px art={pouch} scale={6} />
          </button>
          {gifts.view}
          <p className={s.hint}>{morning.hint}</p>
        </div>
        <div className={s.dawn}>
          <Px art={sun} scale={6} className={s.sun} />
          <div className={s.snowfield}>
            <Suspense fallback={<div className={s.stage} />}>
              <Stage friends={friends} withSheep cheer={luck} />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  );
}
