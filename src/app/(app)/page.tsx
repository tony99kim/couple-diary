import Link from "next/link";
import { Suspense } from "react";
import { BookHeart, ChevronRight, HandHeart, PenLine } from "lucide-react";
import { getPeople, displayName, type Profile } from "@/lib/data";
import { formatDate, timeAgo, todayKST } from "@/lib/time";
import { josa } from "@/lib/josa";
import { savePrayer } from "@/app/actions";
import { Badge, Button, Card, Loading, SectionTitle, cx, inputClass } from "@/components/ui";
import { InviteCard } from "@/components/invite-card";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeContent />
    </Suspense>
  );
}

function MoodCard({ person, label, mine }: { person: Profile | null; label: string; mine?: boolean }) {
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
      <span className="text-4xl leading-none">{person?.mood_emoji ?? (mine ? "🙂" : "🫥")}</span>
      <p className="line-clamp-2 min-h-10 text-sm font-medium text-stone-700">
        {person?.mood_text ?? (mine ? "지금 기분을 알려 주세요" : "아직 소식이 없어요")}
      </p>
      <span className="text-[11px] text-stone-400">{person?.mood_updated_at ? timeAgo(person.mood_updated_at) : " "}</span>
    </div>
  );
  return mine ? <Link href="/mood">{body}</Link> : body;
}

async function HomeContent() {
  const { user, me, partner, supabase } = await getPeople();
  const today = todayKST();
  const partnerName = displayName(partner);

  const [{ data: prayers }, { data: diaries }, { count: draftCount }] = await Promise.all([
    supabase.from("prayers").select("author_id, content").eq("for_date", today),
    supabase
      .from("diaries")
      .select("id, title, content, author_id, is_private, created_at, comments(count)")
      .eq("is_draft", false)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase.from("diaries").select("id", { count: "exact", head: true }).eq("is_draft", true).eq("author_id", user.id),
  ]);

  const myPrayer = prayers?.find((p) => p.author_id === user.id);
  const partnerPrayer = prayers?.find((p) => p.author_id !== user.id);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const greeting = hour < 6 ? "늦은 밤이에요" : hour < 12 ? "좋은 아침이에요" : hour < 18 ? "좋은 오후예요" : "오늘 하루 수고했어요";

  return (
    <>
      <header className="pt-2">
        <p className="text-sm font-medium text-brand-500">{formatDate(new Date().toISOString())}</p>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-stone-900">
          {greeting},<br />
          {displayName(me)} {partner && <span className="text-brand-500">♥ {partnerName}</span>}
        </h1>
      </header>

      {!partner && <InviteCard />}

      {/* 지금 우리 마음 */}
      <section>
        <SectionTitle>지금 우리 마음</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <MoodCard person={me} label="나" mine />
          <MoodCard person={partner} label={partner ? partnerName : "상대방"} />
        </div>
      </section>

      {/* 오늘의 기도 */}
      <Card>
        <SectionTitle
          icon={<HandHeart className="size-4" />}
          action={
            <Link href="/prayer" className="flex items-center text-xs font-semibold text-stone-400">
              지난 기도 <ChevronRight className="size-3.5" />
            </Link>
          }
        >
          오늘의 기도 한 줄
        </SectionTitle>

        {partner && (
          <div className="mb-3 rounded-2xl bg-amber-50/70 p-4">
            <p className="text-xs font-semibold text-amber-600">{partnerName} → 나</p>
            <p className={cx("mt-1 text-[15px] leading-6", partnerPrayer ? "text-stone-800" : "text-stone-400")}>
              {partnerPrayer?.content ?? "아직 오늘의 기도가 도착하지 않았어요"}
            </p>
          </div>
        )}

        <p className="mb-1.5 px-1 text-xs font-semibold text-stone-400">나 → {partner ? partnerName : "상대방"}</p>
        <form action={savePrayer} className="flex items-center gap-2">
          <input
            name="content"
            defaultValue={myPrayer?.content ?? ""}
            placeholder={partner ? `${josa(partnerName, "을/를")} 위한 오늘의 기도` : "오늘의 기도"}
            className={inputClass}
            required
          />
          <Button size="md" className="px-4">
            {myPrayer ? "수정" : "보내기"}
          </Button>
        </form>
      </Card>

      {/* 최근 일기 */}
      <Card>
        <SectionTitle
          icon={<BookHeart className="size-4" />}
          action={
            <Link href="/diary/new" className="flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-600">
              <PenLine className="size-3.5" /> 쓰기
            </Link>
          }
        >
          최근 일기
        </SectionTitle>
        {draftCount ? (
          <Link href="/diary?f=draft" className="mb-2 flex items-center justify-between rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-500">
            <span>✏️ 쓰다 만 일기 {draftCount}개</span>
            <ChevronRight className="size-4" />
          </Link>
        ) : null}
        {diaries && diaries.length > 0 ? (
          <ul className="flex flex-col">
            {diaries.map((d) => {
              const mine = d.author_id === user.id;
              const count = (d.comments as unknown as { count: number }[])[0]?.count ?? 0;
              return (
                <li key={d.id}>
                  <Link href={`/diary/${d.id}`} className="flex items-center gap-3 rounded-2xl px-1 py-2.5 active:bg-brand-50/60">
                    <span
                      className={cx(
                        "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                        mine ? "bg-stone-100 text-stone-500" : "bg-brand-100 text-brand-600",
                      )}
                    >
                      {(mine ? displayName(me) : partnerName).slice(0, 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-stone-800">{d.title || d.content.slice(0, 30)}</p>
                      <p className="text-xs text-stone-400">
                        {mine ? "나" : partnerName} · {timeAgo(d.created_at)}
                        {count > 0 && ` · 댓글 ${count}`}
                      </p>
                    </div>
                    {d.is_private && <Badge tone="stone">🔒</Badge>}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-4 text-center text-sm text-stone-400">첫 일기를 써 볼까요?</p>
        )}
      </Card>
    </>
  );
}
