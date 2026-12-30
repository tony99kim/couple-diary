import Link from "next/link";
import { Heart, PenLine } from "lucide-react";
import type { Profile } from "@/lib/data";
import { timeAgo } from "@/lib/time";
import { isStale, needActive, parseNeeds, pastDayLabel, sleepBadge, sleepState } from "@/lib/mood";
import type { Dot } from "@/lib/dot";
import type { Outfit } from "@/lib/special";
import { DotStage, MyDotStage } from "@/components/dot-stage";
import { MoodAsk } from "@/components/mood-ask";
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
  dot,
  outfit,
  lines,
  ask,
  asOf,
}: {
  person: Profile | null;
  label: string;
  mine?: boolean;
  cared?: boolean; // 이 마음의 "필요해"를 상대가 챙겨줬는지
  dot?: Dot | null; // 도트 친구 (있는 사람만)
  outfit?: Outfit; // 특별한 날의 모습
  lines?: string[]; // 캐릭터가 말하는 유행어
  ask?: { asked: boolean } | null; // 상대에게 "오늘 어때?"를 물어볼 수 있으면. asked: 이미 물어봤고 답을 기다리는 중
  asOf: number; // 이 내용을 서버에서 읽기 시작한 때
}) {
  const pastDay = pastDayLabel(person?.mood_updated_at);
  const stale = !!pastDay || isStale(person?.mood_emoji, person?.mood_updated_at);
  const needs = needActive(person?.mood_updated_at) ? parseNeeds(person?.mood_need) : [];
  const sleep = sleepState(person?.mood_need, person?.mood_updated_at);
  const Stage = mine ? MyDotStage : DotStage;
  return (
    <div
      className={cx(
        "relative isolate flex h-full flex-col gap-2 rounded-[24px] p-4 transition",
        // 캐릭터를 누를 때는 카드가 눌린 것처럼 줄어들지 않게
        mine && "has-[a:active]:scale-[0.98]",
        mine ? "bg-white/90 ring-1 ring-brand-100" : "bg-gradient-to-br from-brand-50 to-white ring-1 ring-brand-100",
      )}
    >
      {/* 카드 전체가 마음 화면으로 가는 링크이고, 캐릭터 칸만 그 위에 있어서 눌러도 넘어가지 않아요 */}
      {mine && <Link href="/mood" aria-label="내 마음 바꾸기" className="absolute inset-0 z-10 rounded-[24px]" />}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-stone-400">{label}</span>
        {mine && <PenLine className="size-3.5 text-stone-300" />}
      </div>
      {dot && (
        <Stage
          asOf={asOf}
          dot={dot}
          emoji={person?.mood_emoji ?? (mine ? "🙂" : "🫥")}
          bubble
          outfit={outfit}
          lines={lines}
          turn={mine ? 0 : 1}
          faded={stale}
          tapLabel={mine ? "내 캐릭터 톡 누르기" : `${label}의 마음 ${person?.mood_emoji ?? "아직 없음"}, 캐릭터 톡 누르기`}
          className="z-20 -mx-1.5"
        />
      )}
      <div className={cx("flex flex-col gap-2 transition", stale && "opacity-50 grayscale-[60%]")}>
        {!dot && <span className="text-4xl leading-none">{person?.mood_emoji ?? (mine ? "🙂" : "🫥")}</span>}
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
      {needs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {needs.map((n) => (
            <span
              key={n.key}
              className="inline-flex min-w-0 max-w-full items-center gap-1 whitespace-nowrap rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-bold text-onbrand"
            >
              <span className="truncate">
                {n.emoji} {n.badge}
              </span>
              {cared && <Heart aria-label="챙겨줬어요" className="size-3 shrink-0" fill="currentColor" />}
            </span>
          ))}
        </div>
      )}
      {sleep && (
        <span className="self-start whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-600 ring-1 ring-brand-100">{sleepBadge(sleep)}</span>
      )}
      <span className="text-[11px] text-stone-400">
        {person?.mood_updated_at ? pastDay ?? `${timeAgo(person.mood_updated_at)}${stale ? " · 예전 마음" : ""}` : " "}
      </span>
      {ask && <MoodAsk asked={ask.asked} />}
    </div>
  );
}

