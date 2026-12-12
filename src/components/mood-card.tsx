import Link from "next/link";
import { Heart, PenLine } from "lucide-react";
import type { Profile } from "@/lib/data";
import { timeAgo } from "@/lib/time";
import { findNeed, isStale, needActive } from "@/lib/mood";
import { cx } from "@/components/ui";

function Gauge({ icon, value }: { icon: string; value: number | null }) {
  if (!value) return null;
  return (
    <span className="flex items-center gap-1.5" aria-label={`${icon} ${value}/5`}>
      <span className="text-[11px] leading-none">{icon}</span>
      <span className="grid flex-1 grid-cols-5 gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={cx("h-1.5 rounded-full", n <= value ? "bg-brand-400" : "bg-stone-200")} />
        ))}
      </span>
    </span>
  );
}

export function MoodCard({
  person,
  label,
  mine,
  cared,
  received,
}: {
  person: Profile | null;
  label: string;
  mine?: boolean;
  cared?: boolean; // 이 마음의 "필요해"를 상대가 챙겨줬는지
  received?: string[]; // 이 마음에 받은 반응 이모지
}) {
  const stale = isStale(person?.mood_emoji, person?.mood_updated_at);
  const need = needActive(person?.mood_updated_at) ? findNeed(person?.mood_need) : null;
  const body = (
    <div
      className={cx(
        "flex h-full flex-col gap-2 rounded-[24px] p-4 transition active:scale-[0.98]",
        mine ? "bg-white/90 ring-1 ring-brand-100" : "bg-gradient-to-br from-brand-50 to-white ring-1 ring-brand-100",
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-stone-400">{label}</span>
        {mine && <PenLine className="size-3.5 text-stone-300" />}
      </div>
      <div className={cx("flex flex-col gap-2 transition", stale && "opacity-50 grayscale-[60%]")}>
        <span className="text-4xl leading-none">{person?.mood_emoji ?? (mine ? "🙂" : "🫥")}</span>
        <p className="line-clamp-2 min-h-10 text-sm font-medium text-stone-700">
          {person?.mood_text ?? (mine ? "지금 기분을 알려 주세요" : "아직 소식이 없어요")}
        </p>
        {(person?.mood_energy || person?.mood_love) && !stale ? (
          <div className="flex flex-col gap-1">
            <Gauge icon="🔋" value={person.mood_energy} />
            <Gauge icon="💗" value={person.mood_love} />
          </div>
        ) : null}
      </div>
      {need && (
        <span className="flex min-w-0 items-center gap-1 self-start rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-bold text-onbrand">
          <span className="truncate">
            {need.emoji} {need.badge}
          </span>
          {cared && <Heart className="size-3 shrink-0" fill="currentColor" />}
        </span>
      )}
      {received && received.length > 0 && (
        <span className="text-[11px] font-semibold text-brand-500">
          {received.join("")} 받았어요
        </span>
      )}
      <span className="text-[11px] text-stone-400">
        {person?.mood_updated_at ? `${timeAgo(person.mood_updated_at)}${stale ? " · 예전 마음" : ""}` : " "}
      </span>
    </div>
  );
  return mine ? <Link href="/mood">{body}</Link> : body;
}

