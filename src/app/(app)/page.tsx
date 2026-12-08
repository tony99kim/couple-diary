import Link from "next/link";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { formatDate, formatDateTime, todayKST } from "@/lib/time";
import { savePrayer, saveMood } from "@/app/actions";
import { Card, Loading, PageTitle, Button, inputClass } from "@/components/ui";

export default function Home() {
  return (
    <>
      <PageTitle>우리 교환일기 💌</PageTitle>
      <Suspense fallback={<Loading />}>
        <HomeContent />
      </Suspense>
    </>
  );
}

const MOODS = ["😊", "🥰", "😴", "😢", "😤", "🤒", "😵‍💫", "🔥"];

async function HomeContent() {
  const { user, me, partner, supabase } = await getPeople();
  const today = todayKST();

  const [{ data: prayers }, { data: diaries }] = await Promise.all([
    supabase.from("prayers").select("author_id, content").eq("for_date", today),
    supabase
      .from("diaries")
      .select("id, title, content, author_id, is_private, created_at")
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  const myPrayer = prayers?.find((p) => p.author_id === user.id);
  const partnerPrayer = prayers?.find((p) => p.author_id !== user.id);
  const nameOf = (id: string) => (id === user.id ? "나" : displayName(partner));

  return (
    <>
      {/* 지금 마음 */}
      <Card>
        <h2 className="mb-3 font-semibold">🌤️ 지금 우리 마음</h2>
        {partner && (
          <div className="mb-4 rounded-xl bg-rose-50 p-3">
            <p className="text-sm text-stone-500">{displayName(partner)}</p>
            <p className="mt-1 text-lg">
              {partner.mood_emoji ?? "🫥"} {partner.mood_text ?? "아직 소식이 없어요"}
            </p>
            {partner.mood_updated_at && (
              <p className="mt-1 text-xs text-stone-400">{formatDateTime(partner.mood_updated_at)}</p>
            )}
          </div>
        )}
        <form action={saveMood} className="flex flex-col gap-2">
          <p className="text-sm text-stone-500">나는 지금…</p>
          <div className="flex flex-wrap gap-1">
            {MOODS.map((m) => (
              <label key={m} className="cursor-pointer">
                <input type="radio" name="mood_emoji" value={m} defaultChecked={me.mood_emoji === m} className="peer sr-only" />
                <span className="block rounded-lg p-1.5 text-2xl peer-checked:bg-rose-100">{m}</span>
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <input name="mood_text" defaultValue={me.mood_text ?? ""} placeholder="예: 회의 지옥… 퇴근하고 싶다" className={inputClass} />
            <Button>공유</Button>
          </div>
        </form>
      </Card>

      {/* 기도 한 줄 */}
      <Card>
        <h2 className="mb-3 font-semibold">🙏 오늘의 기도 한 줄 <span className="text-sm font-normal text-stone-400">{formatDate(new Date().toISOString())}</span></h2>
        {partner && (
          <div className="mb-3 rounded-xl bg-amber-50 p-3">
            <p className="text-sm text-stone-500">{displayName(partner)}의 기도</p>
            <p className="mt-1">{partnerPrayer?.content ?? "아직 오늘의 기도가 없어요"}</p>
          </div>
        )}
        <form action={savePrayer} className="flex gap-2">
          <input
            name="content"
            defaultValue={myPrayer?.content ?? ""}
            placeholder={`${displayName(partner)}를 위한 오늘의 기도`}
            className={inputClass}
            required
          />
          <Button>{myPrayer ? "수정" : "보내기"}</Button>
        </form>
      </Card>

      {/* 최근 일기 */}
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">📔 최근 일기</h2>
          <Link href="/diary/new" className="text-sm text-rose-500">+ 쓰기</Link>
        </div>
        {diaries && diaries.length > 0 ? (
          <ul className="flex flex-col divide-y divide-rose-50">
            {diaries.map((d) => (
              <li key={d.id}>
                <Link href={`/diary/${d.id}`} className="block py-2">
                  <p className="truncate font-medium">{d.is_private && "🔒 "}{d.title || d.content.slice(0, 30)}</p>
                  <p className="text-xs text-stone-400">{nameOf(d.author_id)} · {formatDate(d.created_at)}</p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-400">첫 일기를 써 볼까요?</p>
        )}
      </Card>
    </>
  );
}
