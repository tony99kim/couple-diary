"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { BodyFold } from "@/components/body-fold";
import { Pick } from "@/components/body-slot";
import { Chip } from "@/components/cycle-log";
import { BUSY, DID, DID_LENGTH, DID_MAX, cleanDid, type BodyDay, type BodyPatch } from "@/lib/body";

const emoji = (name: string) => DID.find((d) => d.label === name)?.emoji ?? "📌";

/** 처음에 보이는 수. 나머지와 직접 더하기는 "더 보기"에 있어요. */
const SHOWN = 4;

/** 한 일(여러 개)과 하루가 빡빡했는지. 상대에게 나가지 않는 하루 기록이에요. options는 이 요일에 자주 누른 것부터. */
export function DidForm({ day, options, past, onChange }: { day: BodyDay; options: string[]; past?: boolean; onChange: (patch: BodyPatch) => void }) {
  const [text, setText] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  // 방금 더한 것과 이 날에만 있는 것은 뒤에
  const [added, setAdded] = useState<string[]>([]);
  const names = [...new Set([...options, ...added, ...day.did])].filter((n, i) => more || i < SHOWN || day.did.includes(n) || added.includes(n));
  const toggle = (n: string) => onChange({ did: day.did.includes(n) ? day.did.filter((x) => x !== n) : [...day.did, n] });
  const add = () => {
    const n = cleanDid(text ?? "");
    setText(null);
    if (!n) return;
    setAdded([...added, n]);
    if (!day.did.includes(n) && day.did.length < DID_MAX) onChange({ did: [...day.did, n] });
  };
  return (
    <div className="flex flex-col gap-3.5">
      <div role="group" aria-label="한 일">
        <p className="mb-1.5 px-1 text-xs font-semibold text-stone-500">{past ? "이날" : "오늘"} 한 일 (여러 개 가능)</p>
        <div className="flex flex-wrap gap-1.5">
          {names.map((n) => (
            <Chip key={n} on={day.did.includes(n)} onClick={() => toggle(n)}>
              {`${emoji(n)} ${n}`}
            </Chip>
          ))}
          {!more && (
            <button type="button" onClick={() => setMore(true)} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-stone-500">
              더 보기 <ChevronDown className="size-4" />
            </button>
          )}
          {more && text === null && (
            <button type="button" onClick={() => setText("")} className="flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold text-brand-600">
              <Plus className="size-4" /> 직접 더하기
            </button>
          )}
        </div>
        {text !== null && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
            className="mt-2 flex gap-1.5"
          >
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={DID_LENGTH}
              aria-label="더할 한 일"
              placeholder="예: 산책, 공부"
              enterKeyHint="done"
              className="min-w-0 flex-1 rounded-2xl bg-white px-4 py-2.5 text-base text-stone-800 outline-none ring-1 ring-inset ring-brand-200 placeholder:text-stone-400 focus:ring-2 focus:ring-brand-400"
            />
            <button type="submit" className="shrink-0 rounded-2xl bg-brand-500 px-4 text-sm font-semibold text-onbrand">
              {cleanDid(text) ? "더하기" : "닫기"}
            </button>
          </form>
        )}
      </div>
      <Pick label={past ? "이날 하루는" : "오늘 하루는"} items={BUSY} value={day.busy} onPick={(busy) => onChange({ busy })} />
    </div>
  );
}

/** 홈의 저녁 창 아래에 접어 두는 "오늘 한 일" */
export function DidFold(props: { day: BodyDay; options: string[]; onChange: (patch: BodyPatch) => void }) {
  const [open, setOpen] = useState(false);
  const { did, busy } = props.day;
  const text = [...did, busy !== null && BUSY[busy].label].filter(Boolean).join(" · ");
  return (
    <BodyFold title="📝 오늘 한 일" text={text || "나만 봐요"} open={open} onToggle={() => setOpen(!open)}>
      <DidForm {...props} />
    </BodyFold>
  );
}
