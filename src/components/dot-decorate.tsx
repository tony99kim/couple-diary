"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { saveDot } from "@/app/actions";
import { keepLook, type Look } from "@/lib/my-look";
import { DOT_BGS, DOT_PROPS, hasGlasses, skinOf, type Dot } from "@/lib/dot";
import { DotStage, DotThumb } from "@/components/dot-stage";
import { Card, cx } from "@/components/ui";

function Tile({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-xs transition active:scale-[0.97]",
        on ? "bg-brand-50 font-bold text-brand-600 ring-2 ring-brand-300" : "font-medium text-stone-500 ring-1 ring-brand-100",
      )}
    >
      {children}
      <span className="break-keep">{label}</span>
    </button>
  );
}

/** 캐릭터 꾸미기: 고르면 바로 저장돼요. 옷이 한 벌뿐이면 옷 칸은 안 나와요. */
export function DotDecorate({ dot, emoji, lines, children }: { dot: Dot; emoji: string | null; lines: string[]; children?: ReactNode }) {
  const [picked, setPicked] = useState<Look>({ skin: dot.skin, prop: dot.prop, bg: dot.bg, glasses: dot.glasses });
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  const last = useRef(0);
  const saved = useRef<Parameters<typeof keepLook>[0]>(null);
  const mine: Dot = { ...dot, ...picked };
  const glasses = hasGlasses(skinOf(dot.sheet, picked.skin), picked.glasses);

  const pick = (change: Partial<Look>) => {
    const before = picked;
    const look = { ...picked, ...change };
    const turn = ++last.current;
    setPicked(look);
    // 홈으로 돌아갔을 때 새로 불러오기를 기다리지 않고 바로 이 모습이에요
    keepLook({ look, at: null });
    setFailed(false);
    start(async () => {
      try {
        const at = await saveDot(change);
        saved.current = { look, at };
        if (turn === last.current) keepLook(saved.current);
      } catch {
        if (turn === last.current) keepLook(saved.current);
        setPicked(before);
        setFailed(true);
      }
    });
  };

  return (
    <>
      <DotStage dot={mine} emoji={emoji} px={4} lines={lines} tapLabel="내 캐릭터 톡 누르기" className="!rounded-[28px] shadow-soft" />
      {failed && (
        <p role="alert" className="-mt-2 px-1 text-xs font-semibold text-danger-600">
          저장하지 못했어요. 잠시 뒤 다시 골라 주세요.
        </p>
      )}
      {children}
      {dot.sheet.length > 1 && (
        <Card>
          <p className="mb-3 text-sm font-semibold text-stone-600">옷</p>
          <div className="grid grid-cols-3 gap-2">
            {dot.sheet.map((s) => (
              <Tile key={s.key} on={picked.skin === s.key} label={s.name} onClick={() => pick({ skin: s.key })}>
                <DotThumb dot={{ ...mine, skin: s.key }} />
              </Tile>
            ))}
          </div>
        </Card>
      )}
      <Card>
        <p className="mb-3 text-sm font-semibold text-stone-600">안경</p>
        <div className="grid grid-cols-2 gap-2">
          {[false, true].map((on) => (
            <Tile key={String(on)} on={glasses === on} label={on ? "안경 쓰기" : "안경 벗기"} onClick={() => pick({ glasses: on })}>
              <DotThumb dot={{ ...mine, glasses: on }} />
            </Tile>
          ))}
        </div>
      </Card>
      <Card>
        <p className="mb-3 text-sm font-semibold text-stone-600">머리 장식</p>
        <div className="grid grid-cols-3 gap-2">
          {DOT_PROPS.map((p) => (
            <Tile key={p.key} on={picked.prop === p.key} label={p.label} onClick={() => pick({ prop: p.key })}>
              <DotThumb dot={{ ...mine, prop: p.key }} />
            </Tile>
          ))}
        </div>
      </Card>
      <Card>
        <p className="mb-1 text-sm font-semibold text-stone-600">배경</p>
        <p className="mb-3 text-xs text-stone-400">‘지금 계절’은 계절이 바뀌면 저절로 바뀌어요. 생일이나 명절 같은 날에는 홈에서 그날 모습이 나왔다가 다음 날 돌아와요.</p>
        <div className="grid grid-cols-3 gap-2">
          {DOT_BGS.map((b) => (
            <Tile key={b.key} on={picked.bg === b.key} label={b.label} onClick={() => pick({ bg: b.key })}>
              <DotThumb dot={mine} season={b.key} className="w-[90%] rounded-lg" />
            </Tile>
          ))}
        </div>
      </Card>
    </>
  );
}
