import { Suspense } from "react";
import Link from "next/link";
import { getDots, getPeople, displayName } from "@/lib/data";
import { formatTime, monthRange, parseMonth, todayKST } from "@/lib/time";
import { saveMood } from "@/app/actions";
import { MOODS, WEATHER_LEGEND, cleanNeeds, moodVersion, needActive, parseSleep, sleepState } from "@/lib/mood";
import { MoodCalendarGrid, type DayLogs } from "@/components/mood-calendar";
import { MonthPages } from "@/components/month-nav";
import { GaugePicker, MoodText, NeedPicker } from "@/components/mood-pickers";
import { Card, Loading } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { DotThumb } from "@/components/dot-stage";
import { SafeForm } from "@/components/safe-form";

export default function MoodPage(props: PageProps<"/mood">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MoodForm {...props} />
      </Suspense>
      <Suspense fallback={<Loading />}>
        <MoodCalendar {...props} />
      </Suspense>
    </>
  );
}

async function MoodForm({ searchParams }: PageProps<"/mood">) {
  const [{ me, partner }, { mine: dot }, { changed }] = await Promise.all([getPeople(), getDots(), searchParams]);
  // 저장된 마음이 바뀌면 key가 바뀌어서 폼을 새로 그려요.
  // (예전에 열어 둔 화면에 남아 있던 한마디가 새 한마디를 덮어쓰지 않게)
  const version = moodVersion(me);
  // 아직 남아 있는 것만 골라진 채로 (필요해는 6시간, 잘 시간은 그 시각까지)
  const sleep = sleepState(me.mood_need, me.mood_updated_at)?.phase === "before" && parseSleep(me.mood_need);
  const need = cleanNeeds([needActive(me.mood_updated_at) ? me.mood_need?.replace(/sleep\d+/, "") : "", sleep && `sleep${sleep}`].filter(Boolean).join(","));
  return (
    <SafeForm key={version} action={saveMood} className="flex flex-col gap-5">
      <input type="hidden" name="back" value="1" />
      <input type="hidden" name="base" value={version} />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[26px] font-extrabold tracking-tight text-stone-900">지금 내 마음은?</h1>
        {dot && (
          <Link
            href="/mood/character"
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/90 py-1 pl-1.5 pr-3.5 text-[13px] font-bold text-brand-600 shadow-soft ring-1 ring-brand-100 transition active:scale-[0.97]"
          >
            <DotThumb dot={dot} className="h-9 w-auto" />
            캐릭터 꾸미기
          </Link>
        )}
      </div>
      <p className="-mt-3 text-sm text-stone-500">{displayName(partner)}의 홈 화면에 바로 보이고 알림도 가요.</p>
      {changed === "1" && (
        <p role="alert" className="-mt-1 rounded-2xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-600">
          다른 곳에서 마음이 먼저 바뀌어서 저장하지 않았어요. 지금 마음을 확인하고 다시 공유해 주세요.
        </p>
      )}
      <Card>
        <div className="grid grid-cols-4 gap-2">
          {MOODS.map(([emoji, label]) => (
            <label key={emoji} className="cursor-pointer">
              <input type="radio" name="mood_emoji" value={emoji} defaultChecked={me.mood_emoji === emoji} className="peer sr-only" />
              <span className="flex flex-col items-center gap-1 rounded-2xl py-3 transition peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-300">
                <span className="text-3xl">{emoji}</span>
                <span className="text-[11px] font-medium text-stone-500">{label}</span>
              </span>
            </label>
          ))}
        </div>
      </Card>
      <Card>
        <p className="mb-2 text-sm font-semibold text-stone-600">한마디</p>
        <MoodText initial={me.mood_text ?? ""} />
      </Card>
      <Card>
        <p className="mb-1 text-sm font-semibold text-stone-600">이거 필요해</p>
        <p className="mb-3 text-xs text-stone-400">고르면 {displayName(partner)}에게 가는 알림에 같이 적혀요. 안 골라도 돼요.</p>
        <NeedPicker initial={need} />
      </Card>
      <Card>
        <p className="mb-1 text-sm font-semibold text-stone-600">오늘의 게이지</p>
        <p className="mb-3 text-xs text-stone-400">많을수록 오른쪽을 눌러요. 안 골라도 돼요.</p>
        <div className="flex flex-col gap-3">
          <GaugePicker name="mood_energy" label="에너지" icon="🔋" initial={me.mood_energy} />
          <GaugePicker name="mood_love" label="사랑" icon="💗" initial={me.mood_love} />
        </div>
      </Card>
      <SubmitButton size="lg" pendingText="공유하는 중…">
        마음 공유하기
      </SubmitButton>
    </SafeForm>
  );
}

async function MoodCalendar({ searchParams }: PageProps<"/mood">) {
  const { m } = await searchParams;
  const { user, partner, supabase } = await getPeople();
  const month = parseMonth(m);
  const { first, next, startISO, endISO } = monthRange(month);
  const { data } = await supabase
    .from("mood_logs")
    .select("user_id, emoji, text, need, energy, love, created_at")
    .gte("created_at", startISO)
    .lt("created_at", endISO)
    .order("created_at");
  // 날짜별로 그날 남긴 마음 (오래된 순)
  const byDay: Record<string, DayLogs> = {};
  for (const l of data ?? []) {
    const d = todayKST(new Date(l.created_at));
    const slot = (byDay[d] ??= { mine: [], theirs: [] });
    (l.user_id === user.id ? slot.mine : slot.theirs).push({
      time: formatTime(l.created_at),
      emoji: l.emoji,
      text: l.text,
      need: l.need,
      energy: l.energy,
      love: l.love,
    });
  }

  const today = todayKST();
  const lastDay = new Date(Date.parse(`${next}T00:00:00Z`) - 86400000).getUTCDate();
  const lead = new Date(`${first}T00:00:00Z`).getUTCDay();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: lastDay }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const partnerName = displayName(partner);

  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="px-1 text-[15px] font-bold text-stone-800">마음 날씨 달력</h2>
      <MonthPages month={month} href={(mm) => `/mood?m=${mm}`}>
      <Card className="px-3">
        <div className="mb-3 flex items-center justify-center gap-4 text-xs font-semibold text-stone-500">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-stone-300" /> 왼쪽 나
          </span>
          {partner && (
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-brand-400" /> 오른쪽 {partnerName}
            </span>
          )}
        </div>
        <MoodCalendarGrid cells={cells} byDay={byDay} today={today} partnerName={partnerName} hasPartner={!!partner} />
        <p className="mt-3 text-center text-[11px] text-stone-400">날짜를 누르면 그날 남긴 마음을 볼 수 있어요</p>
        <div className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[11px] text-stone-500">
          {WEATHER_LEGEND.map(([w, l]) => (
            <span key={w} className="whitespace-nowrap">
              {w} {l}
            </span>
          ))}
        </div>
      </Card>
      </MonthPages>
    </section>
  );
}
