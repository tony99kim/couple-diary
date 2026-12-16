"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { content } from "./content";
import PixelFriends from "./pixel-friends";
import s from "./hundred.module.css";

type Burst = { id: number; hearts: { x: number; y: number; r: number; d: number; size: number }[] };

function Heart({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} style={style}>
      <path d="M12 20.6s-7.6-4.6-9.4-9.3C1.4 8.1 3.3 4.6 6.7 4.2c2.1-.3 3.9.8 5.3 2.6 1.4-1.8 3.2-2.9 5.3-2.6 3.4.4 5.3 3.9 4.1 7.1-1.8 4.7-9.4 9.3-9.4 9.3z" />
    </svg>
  );
}

// 글 속 ♥ 는 로즈 핑크로
function withHeart(text: string) {
  const parts = text.split("♥");
  return parts.map((part, i) => (
    <span key={i}>
      {part}
      {i < parts.length - 1 && <span className={s.heartMark}>♥</span>}
    </span>
  ));
}

// 화면에 들어오면 부드럽게 나타나게 해요
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add(s.shown));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add(s.shown);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

export default function Letter() {
  const { intro, letter, next, date } = content;
  const letterRef = useRef<HTMLElement>(null);
  const [opened, setOpened] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [pressed, setPressed] = useState(false);
  const [cheer, setCheer] = useState(0);
  useReveal();

  const openLetter = () => {
    setOpened(true);
    letterRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const burst = useCallback(() => {
    const id = Date.now() + Math.random();
    const count = 18;
    const hearts = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 70 + Math.random() * 70;
      return {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist - 30,
        r: (Math.random() - 0.5) * 60,
        d: Math.random() * 120,
        size: 10 + Math.random() * 12,
      };
    });
    setBursts((b) => [...b.slice(-3), { id, hearts }]);
    setPressed(true);
    setCheer((c) => c + 1);
    if (navigator.vibrate) navigator.vibrate(12);
    window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1600);
  }, []);

  return (
    <div className={s.page}>
      {/* 1. 인트로 */}
      <section className={`${s.intro} ${opened ? s.introOpened : ""}`}>
        <div className={s.floaters} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Heart key={i} className={s.floater} />
          ))}
        </div>
        <div className={s.introInner}>
          <p className={s.eyebrow}>
            {intro.eyebrow}
            <span className={s.dot} />
            {date}
          </p>
          <h1 className={s.title}>
            <span>{intro.title[0]}</span>
            <em>{intro.title[1]}</em>
          </h1>
          <Heart className={s.beat} />
          <p className={s.introMsg}>{intro.message}</p>
          <button type="button" className={s.openBtn} onClick={openLetter}>
            {intro.button}
          </button>
        </div>
        <div className={s.introStage}>
          <PixelFriends />
        </div>
        <div className={s.scrollCue} aria-hidden="true" />
      </section>

      {/* 2. 편지 */}
      <section ref={letterRef} className={s.letterSection}>
        <p className={s.label} data-reveal>
          {letter.label}
        </p>
        <article className={s.paper} data-reveal>
          <p className={s.to}>{letter.to}</p>
          <div className={s.lines}>
            {letter.lines.map((line, i) => (
              <p key={i} className={s.line} style={{ "--i": i } as CSSProperties}>
                {withHeart(line)}
              </p>
            ))}
          </div>
          <p className={s.from} style={{ "--i": letter.lines.length + 1 } as CSSProperties}>
            {letter.from}
          </p>
        </article>
      </section>

      {/* 3. 앞으로의 페이지 */}
      <section className={s.nextSection}>
        <p className={s.label} data-reveal>
          {next.label}
        </p>
        <h2 className={s.nextTitle} data-reveal>
          {next.title}
        </h2>
        <ol className={s.cards}>
          {next.items.map((item) => (
            <li key={item.no} className={s.card} data-reveal>
              <span className={s.cardNo}>{item.no}</span>
              <span className={s.cardText}>{item.text}</span>
            </li>
          ))}
        </ol>

        <div className={s.closing} data-reveal>
          {next.closing.map((line, i) => (
            <p key={i} className={s.line} style={{ "--i": i } as CSSProperties}>
              {line}
            </p>
          ))}
          <p className={s.signoff} style={{ "--i": next.closing.length + 1 } as CSSProperties}>
            {withHeart(next.signoff)}
          </p>
        </div>

        <div className={s.heartWrap} data-reveal>
          <button
            type="button"
            className={`${s.heartBtn} ${pressed ? s.heartPressed : ""}`}
            onClick={burst}
            aria-label="하트 보내기"
          >
            <Heart />
          </button>
          {bursts.map((b) => (
            <div key={b.id} className={s.burst} aria-hidden="true">
              {b.hearts.map((h, i) => (
                <Heart
                  key={i}
                  className={s.burstHeart}
                  // 하트마다 날아가는 방향과 크기가 달라요
                  style={
                    {
                      "--x": `${h.x}px`,
                      "--y": `${h.y}px`,
                      "--r": `${h.r}deg`,
                      "--d": `${h.d}ms`,
                      "--s": `${h.size}px`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          ))}
          <p className={s.heartHint}>{next.heartHint}</p>
        </div>

        <div className={s.endStage}>
          <PixelFriends cheer={cheer} />
        </div>

        <p className={s.footer}>{date} · OUR 100 DAYS</p>
      </section>
    </div>
  );
}
