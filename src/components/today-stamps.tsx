import Link from "next/link";
import { cx } from "@/components/ui";

const ITEMS = [
  { key: "prayer", emoji: "🙏", label: "기도" },
  { key: "diary", emoji: "📔", label: "일기" },
  { key: "mood", emoji: "🌤️", label: "마음" },
  { key: "answer", emoji: "💭", label: "질문" },
] as const;

export type StampKey = (typeof ITEMS)[number]["key"];

/** 내 도장을 누르면 쓰러 가는 곳 */
const GO: Record<StampKey, string> = { prayer: "/#prayer", diary: "/diary/new", mood: "/mood", answer: "/#question" };

export function TodayStamps({ rows }: { rows: { name: string; done: Set<StampKey>; mine?: boolean }[] }) {
  const all = rows.every((r) => r.done.size === ITEMS.length);
  return (
    <section className="rounded-[28px] bg-white/90 p-4 shadow-soft ring-1 ring-brand-100/60">
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="text-[15px] font-bold text-stone-800">오늘의 도장</h2>
        <span className="text-xs font-semibold text-brand-500">{all ? "오늘도 완벽해요 🎉" : "내 도장을 누르면 쓰러 가요"}</span>
      </div>
      <div className="flex flex-col gap-2">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-2">
            <span className="w-12 shrink-0 truncate text-xs font-semibold text-stone-500">{r.name}</span>
            <div className="grid flex-1 grid-cols-4 gap-1.5">
              {ITEMS.map((it) => {
                const on = r.done.has(it.key);
                const className = cx(
                  "flex items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-semibold transition",
                  on ? "bg-brand-500 text-onbrand" : r.mine ? "bg-white text-stone-600 ring-1 ring-brand-200" : "bg-stone-100 text-stone-400",
                  r.mine && "active:scale-95",
                );
                const inner = (
                  <>
                    <span className={cx(!on && !r.mine && "grayscale opacity-60")}>{it.emoji}</span>
                    {it.label}
                  </>
                );
                return r.mine ? (
                  <Link key={it.key} href={on && it.key === "diary" ? "/diary?f=mine" : GO[it.key]} aria-label={`${it.label} ${on ? "보기" : "쓰러 가기"}`} className={className}>
                    {inner}
                  </Link>
                ) : (
                  <span key={it.key} className={className}>
                    {inner}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
