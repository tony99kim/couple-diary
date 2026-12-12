import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { monthRange, parseMonth, todayKST } from "@/lib/time";
import { saveMood } from "@/app/actions";
import { MOODS, WEATHER_LEGEND, needActive, weatherOf } from "@/lib/mood";
import { MonthNav } from "@/components/month-nav";
import { GaugePicker, NeedPicker } from "@/components/mood-pickers";
import { Button, Card, Loading, cx, inputClass } from "@/components/ui";

const PRESETS = ["보고 싶어", "회의 중이라 답장 늦어", "퇴근하고 싶다", "운동 중", "집 가는 중", "곧 잘 거야"];

export default function MoodPage(props: PageProps<"/mood">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MoodForm />
      </Suspense>
      <Suspense fallback={<Loading />}>
        <MoodCalendar {...props} />
      </Suspense>
    </>
  );
}

async function MoodForm() {
  const { me, partner } = await getPeople();
  return (
    <form action={saveMood} className="flex flex-col gap-5">
      <input type="hidden" name="back" value="1" />
      <h1 className="text-[26px] font-extrabold tracking-tight text-stone-900">지금 내 마음은?</h1>
      <p className="-mt-3 text-sm text-stone-500">{displayName(partner)}의 홈 화면에 바로 보여요.</p>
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
        <input name="mood_text" list="mood-presets" defaultValue={me.mood_text ?? ""} placeholder="예: 회의 지옥… 퇴근하고 싶다" className={inputClass} />
        <datalist id="mood-presets">
          {PRESETS.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </Card>
      <Card>
        <p className="mb-1 text-sm font-semibold text-stone-600">이거 필요해</p>
        <p className="mb-3 text-xs text-stone-400">고르면 {displayName(partner)}에게 알림이 가요. 안 골라도 돼요.</p>
        <NeedPicker initial={needActive(me.mood_updated_at) ? me.mood_need : null} />
      </Card>
      <Card>
        <p className="mb-3 text-sm font-semibold text-stone-600">오늘의 게이지</p>
        <div className="flex flex-col gap-3">
          <GaugePicker name="mood_energy" label="에너지" icon="🔋" initial={me.mood_energy} />
          <GaugePicker name="mood_love" label="사랑" icon="💗" initial={me.mood_love} />
        </div>
      </Card>
      <Button size="lg">마음 공유하기</Button>
    </form>
  );
}

async function MoodCalendar({ searchParams }: PageProps<"/mood">) {
  const { m } = await searchParams;
  const month = parseMonth(m);
  const { first, next, startISO, endISO } = monthRange(month);
  const { user, partner, supabase } = await getPeople();
  const { data } = await supabase
    .from("mood_logs")
    .select("user_id, emoji, created_at")
    .gte("created_at", startISO)
    .lt("created_at", endISO)
    .order("created_at");
  // 날짜별 마지막 기분
  const last = new Map<string, string>();
  for (const l of data ?? []) if (l.emoji) last.set(`${l.user_id}:${todayKST(new Date(l.created_at))}`, l.emoji);

  const today = todayKST();
  const lastDay = new Date(Date.parse(`${next}T00:00:00Z`) - 86400000).getUTCDate();
  const lead = new Date(`${first}T00:00:00Z`).getUTCDay();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: lastDay }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const partnerName = displayName(partner);

  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="px-1 text-[15px] font-bold text-stone-800">마음 날씨 달력</h2>
      <MonthNav month={month} href={(mm) => `/mood?m=${mm}`} />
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
        <div className="grid grid-cols-7 gap-1 text-center">
          {["일", "월", "화", "수", "목", "금", "토"].map((w, i) => (
            <span key={w} className={cx("pb-1 text-[11px] font-semibold", i === 0 ? "text-brand-500" : "text-stone-400")}>
              {w}
            </span>
          ))}
          {cells.map((d, i) => {
            if (!d) return <span key={`e${i}`} />;
            const mine = last.get(`${user.id}:${d}`);
            const theirs = partner ? last.get(`${partner.id}:${d}`) : undefined;
            const future = d > today;
            return (
              <div
                key={d}
                className={cx(
                  "flex aspect-[4/5] flex-col items-center justify-center gap-0.5 rounded-xl",
                  d === today ? "bg-brand-50 ring-1 ring-brand-200" : mine || theirs ? "bg-stone-50" : "",
                  future && "opacity-40",
                )}
              >
                <span className={cx("text-[10px] font-semibold", d === today ? "text-brand-600" : "text-stone-400")}>{Number(d.slice(8))}</span>
                <span className="flex h-4 items-center gap-px text-[13px] leading-none">
                  <span title={mine ? `나 ${mine}` : undefined}>{weatherOf(mine)}</span>
                  {partner && <span title={theirs ? `${partnerName} ${theirs}` : undefined}>{weatherOf(theirs)}</span>}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[11px] text-stone-500">
          {WEATHER_LEGEND.map(([w, l]) => (
            <span key={w} className="whitespace-nowrap">
              {w} {l}
            </span>
          ))}
        </div>
      </Card>
    </section>
  );
}
