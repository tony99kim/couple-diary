import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { recentDays, todayKST } from "@/lib/time";
import { saveMood } from "@/app/actions";
import { Button, Card, Loading, inputClass } from "@/components/ui";

const MOODS = [
  ["😊", "좋아"], ["🥰", "설레"], ["😆", "신나"], ["😌", "평온"],
  ["😴", "졸려"], ["🥱", "피곤"], ["😢", "슬퍼"], ["😤", "화나"],
  ["🤒", "아파"], ["😵‍💫", "정신없어"], ["🍚", "배고파"], ["🔥", "열일 중"],
];
const PRESETS = ["보고 싶어", "회의 중이라 답장 늦어", "퇴근하고 싶다", "운동 중", "집 가는 중", "곧 잘 거야"];

export default function MoodPage() {
  return (
    <>
      <Link href="/" className="flex w-fit items-center gap-1 text-sm text-stone-400">
        <ChevronLeft className="size-4" /> 홈
      </Link>
      <Suspense fallback={<Loading />}>
        <MoodForm />
        <MoodHistory />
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
      <Button size="lg">마음 공유하기</Button>
    </form>
  );
}

async function MoodHistory() {
  const { user, partner, supabase } = await getPeople();
  const { days, since } = recentDays(14);
  const { data } = await supabase.from("mood_logs").select("user_id, emoji, created_at").gte("created_at", since).order("created_at");
  // 날짜별 마지막 기분
  const last = (uid: string) => {
    const m = new Map<string, string>();
    for (const l of data ?? []) if (l.user_id === uid && l.emoji) m.set(todayKST(new Date(l.created_at)), l.emoji);
    return m;
  };
  const rows = [
    { name: "나", map: last(user.id) },
    ...(partner ? [{ name: displayName(partner), map: last(partner.id) }] : []),
  ];
  return (
    <Card className="mt-1">
      <p className="mb-3 text-sm font-bold text-stone-700">최근 2주 기분</p>
      <div className="overflow-x-auto [scrollbar-width:none]">
        <table className="w-max border-separate border-spacing-1 text-center">
          <thead>
            <tr>
              <th />
              {days.map((d) => (
                <th key={d} className="w-8 text-[10px] font-medium text-stone-400">
                  {Number(d.slice(8))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td className="pr-1 text-left text-[11px] font-semibold text-stone-500">{r.name}</td>
                {days.map((d) => (
                  <td key={d} className="size-8 rounded-lg bg-stone-50 text-lg">
                    {r.map.get(d) ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
