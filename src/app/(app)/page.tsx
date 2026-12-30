import Link from "next/link";
import { Suspense } from "react";
import { BookHeart, ChevronRight, HandHeart, MessageCircleHeart, PenLine } from "lucide-react";
import { getDotLines, getDots, getPeople, displayName, type Profile } from "@/lib/data";
import { PRAYER_DAY_START, daysAgoISO, hoursAgoISO, formatDate, formatDay, prayerDay, timeAgo, todayKST } from "@/lib/time";
import { josa } from "@/lib/josa";
import { AnswerBox } from "@/components/answer-box";
import { PrayerBox } from "@/components/prayer-box";
import { questionFor } from "@/lib/questions";
import { HeartButton } from "@/components/heart-button";
import { StampsStill, TodayStamps, type StampKey } from "@/components/today-stamps";
import { Badge, Card, Loading, SectionTitle, cx } from "@/components/ui";
import { BodyLine } from "@/components/body-line";
import { InviteCard } from "@/components/invite-card";
import { MoodActions } from "@/components/mood-actions";
import { MoodCard } from "@/components/mood-card";
import { SavedHomeDone } from "@/components/saved-home";
import { StartCard } from "@/components/start-card";
import { TogetherCard } from "@/components/together-card";
import { ASK_AGAIN_HOURS, ASK_SHOW_HOURS, canAsk, needActive } from "@/lib/mood";
import { MoodAnswer } from "@/components/mood-answer";
import { TalkCard, type Talk } from "@/components/talk-card";
import { UpdatePopup } from "@/components/update-popup";
import { specialFor, upcomingSpecialDays } from "@/lib/special";
import { linesOf } from "@/lib/dot";
import { releasesFor } from "@/lib/updates";
import { todayPings } from "@/lib/pings";
import { TALKS_MAX } from "@/lib/limits";

// 하단 메뉴를 오갈 때 30초 안에 본 화면은 기다리지 않고 바로 보여 줘요. 저장하거나 상대가 바꾸면 바로 새로 불러와요 (live-refresh.tsx).
export const unstable_dynamicStaleTime = 30;

export default function Home() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeContent />
    </Suspense>
  );
}

/** 다 불러온 홈과 같은 자리에: 도장 버튼, 날짜와 인사 줄, 그 아래 칸들 */
function HomeLoading() {
  return (
    <>
      <StampsStill />
      <div aria-hidden className="h-[109px]" />
      <Loading />
    </>
  );
}

async function HomeContent() {
  const { user, me, partner, since, supabase } = await getPeople();
  // 읽기 시작한 때. 이 뒤에 저장한 것은 아래 내용에 없을 수 있어요
  const stamp = new Date().getTime();
  const today = todayKST();
  const prayerDate = prayerDay();
  const partnerName = displayName(partner);

  const dayStart = new Date(`${today}T00:00:00+09:00`).toISOString();
  // 챙겨줬어·오늘 어때?: 오늘과 지금 두 사람 마음이 올라온 뒤 것만 (최대 3일)
  const pingSince = [dayStart, hoursAgoISO(ASK_SHOW_HOURS), me.mood_updated_at, partner?.mood_updated_at]
    .filter((x): x is string => !!x)
    .reduce((a, b) => (a < b ? a : b));
  const floor = daysAgoISO(3);
  const [
    { data: prayers, hearts: prayerReactions },
    { data: diaries },
    { count: draftCount },
    { data: todayDiaries },
    { data: answered },
    { data: answers },
    { data: pings },
    dots,
    dotLines,
    counts,
    { data: talks },
    { data: recorder },
  ] = await Promise.all([
    // 하트는 오늘 기도를 읽자마자 이어서 물어요 (다른 것들이 끝나기를 기다리지 않게)
    supabase
      .from("prayers")
      .select("id, author_id, content")
      .eq("for_date", prayerDate)
      .then(async ({ data }) => {
        const ids = (data ?? []).map((p) => p.id as string);
        const { data: hearts } = ids.length ? await supabase.from("reactions").select("target_id, user_id").eq("target_type", "prayer").in("target_id", ids) : { data: null };
        return { data, hearts };
      }),
    supabase
      .from("diaries")
      .select("id, title, content, author_id, is_private, created_at, comments(count)")
      .eq("is_draft", false)
      .order("created_at", { ascending: false })
      .limit(2),
    supabase.from("diaries").select("id", { count: "exact", head: true }).eq("is_draft", true).eq("author_id", user.id),
    supabase.from("diaries").select("author_id").eq("is_draft", false).gte("created_at", dayStart),
    supabase.rpc("answered_users", { d: today }),
    supabase.from("answers").select("user_id, content").eq("question_date", today),
    supabase
      .from("mood_pings")
      .select("from_id, kind, created_at")
      .in("kind", ["care", "ask"])
      .gte("created_at", pingSince > floor ? pingSince : floor)
      .order("created_at", { ascending: false })
      .limit(1000),
    getDots(),
    getDotLines(),
    // 횟수는 많이 눌러도 정확하게 DB가 세어 줘요 (줄을 가져와서 세면 상한에 걸려 줄어 보여요)
    todayPings(supabase),
    supabase.from("talks").select("id, author_id, title, wanted_at").is("heard_at", null).order("created_at", { ascending: false }).limit(TALKS_MAX * 2),
    // 컨디션 한 줄의 자리를 비워 둘지만 봐요. 홈은 기기에 저장되니 기록은 여기서 읽지 않아요 (body-line.tsx)
    me.gender === "f" ? supabase.from("cycle_settings").select("user_id").eq("user_id", user.id).maybeSingle() : { data: null },
  ]);

  const after_ = (iso: string, since: string | null) => !!since && iso >= since;
  const pingsBy = (from: string | undefined, kind: string, since: string | null) =>
    (pings ?? []).filter((p) => p.from_id === from && p.kind === kind && after_(p.created_at, since));
  const myNeedCared = pingsBy(partner?.id, "care", me.mood_updated_at).length > 0;
  const iCared = pingsBy(user.id, "care", partner?.mood_updated_at ?? null).length > 0;
  const partnerNeed = partner && needActive(partner.mood_updated_at) ? partner.mood_need : null;

  // 오늘 어때?: 마음을 새로 남기면 답한 거예요
  const askedBy = (from: string | undefined, to: Profile | null, hours: number) =>
    (pings ?? []).some((p) => p.from_id === from && p.kind === "ask" && p.created_at >= hoursAgoISO(hours) && (!to?.mood_updated_at || p.created_at >= to.mood_updated_at));
  const askedMe = !!partner && askedBy(partner.id, me, ASK_SHOW_HOURS);
  const ask = partner && canAsk(partner) ? { asked: askedBy(user.id, partner, ASK_AGAIN_HOURS) } : null;

  const answeredSet = new Set<string>((answered as string[] | null) ?? []);
  const stampsFor = (p: Profile): StampKey[] => {
    const s: StampKey[] = [];
    if (prayers?.some((x) => x.author_id === p.id)) s.push("prayer");
    if (todayDiaries?.some((x) => x.author_id === p.id)) s.push("diary");
    if (p.mood_updated_at && p.mood_updated_at >= dayStart) s.push("mood");
    if (answeredSet.has(p.id)) s.push("answer");
    return s;
  };
  const myAnswer = answers?.find((a) => a.user_id === user.id);
  const partnerAnswer = answers?.find((a) => a.user_id !== user.id);
  const partnerAnswered = partner ? answeredSet.has(partner.id) : false;
  const question = questionFor(today);

  const myPrayer = prayers?.find((p) => p.author_id === user.id);
  const partnerPrayer = prayers?.find((p) => p.author_id !== user.id);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const couple = { partnerName: partner && partnerName, since, myBirthday: me.birthday, partnerBirthday: partner?.birthday };
  const special = specialFor(today, couple);
  const greeting = special?.greeting ?? (hour < 6 ? "늦은 밤이에요" : hour < 12 ? "좋은 아침이에요" : hour < 18 ? "좋은 오후예요" : "오늘 하루 수고했어요");

  return (
    <>
      <SavedHomeDone stamp={stamp} />

      {/* 오래 안 열었어도 창이 너무 길지 않게 최근 다섯 번까지만 */}
      <UpdatePopup releases={releasesFor(!!dots.mine).filter((r) => !r.quiet).slice(0, 5)} isNew={!me.mood_updated_at} />

      <TodayStamps mine={stampsFor(me)} partner={partner && { name: partnerName, done: stampsFor(partner) }} />

      <header>
        {/* 날짜는 오른쪽 위 버튼들과 한 줄 */}
        <p className="flex h-10 items-center pr-48 text-sm font-medium text-brand-500">{formatDate(new Date().toISOString())}</p>
        <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-stone-900">
          {greeting},<br />
          {displayName(me)} {partner && <span className="text-brand-500">♥ {partnerName}</span>}
        </h1>
        {special && (
          <p className="mt-2 text-sm font-semibold text-stone-600">
            {special.emoji} {special.line}
          </p>
        )}
      </header>

      {recorder && <BodyLine stamp={stamp} />}

      {!partner && <InviteCard />}

      <StartCard hasMood={!!me.mood_updated_at} />

      <TogetherCard
        since={since}
        today={today}
        days={upcomingSpecialDays(today, couple)}
        noBirthday={{ me: !me.birthday, partnerName: partner && !partner.birthday ? partnerName : null }}
      />

      {/* 지금 우리 마음 */}
      <section>
        <SectionTitle>지금 우리 마음</SectionTitle>
        {askedMe && <MoodAnswer partnerName={partnerName} />}
        <div className="grid grid-cols-2 gap-3">
          <MoodCard asOf={stamp} person={me} label="나" mine cared={myNeedCared} dot={dots.mine} outfit={special?.mine} lines={linesOf(dotLines, user.id)} />
          <MoodCard asOf={stamp} person={partner} label={partner ? partnerName : "상대방"} cared={iCared} dot={dots.partner} outfit={special?.partner} lines={linesOf(dotLines, partner?.id)} ask={ask} />
        </div>
        {partner && talks && <TalkCard talks={talks as Talk[]} me={user.id} partnerName={partnerName} />}
        {partner && (
          <div className="mt-3">
            <MoodActions
              partnerName={partnerName}
              need={partnerNeed}
              cared={iCared}
              sentReacts={counts.reacts(user.id)}
              myPokes={counts.pokes(user.id)}
              received={{ ...counts.reacts(partner.id), poke: counts.pokes(partner.id) }}
            />
          </div>
        )}
      </section>

      {/* 오늘의 기도 */}
      <Card id="prayer" className="scroll-mt-(--jump-top)">
        <SectionTitle
          icon={<HandHeart className="size-4" />}
          action={
            <Link href="/prayer" className="-my-3 -mr-2 flex items-center rounded-full px-2 py-3 text-xs font-semibold text-stone-400 active:bg-brand-50">
              지난 기도 <ChevronRight className="size-3.5" />
            </Link>
          }
        >
          오늘의 기도 한 줄
        </SectionTitle>
        {prayerDate !== today && (
          <p className="-mt-1 mb-3 break-keep px-1 text-xs text-stone-500">
            새벽 {PRAYER_DAY_START}시까지는 {formatDay(prayerDate)}의 기도로 남아요.
          </p>
        )}

        {partner && (
          <div className="mb-3 flex items-start gap-3 rounded-2xl bg-amber-50/70 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-amber-600">{partnerName} → 나</p>
              <p className={cx("mt-1 whitespace-pre-wrap text-[15px] leading-6", partnerPrayer ? "text-stone-800" : "text-stone-400")}>
                {partnerPrayer?.content ?? "아직 오늘의 기도가 도착하지 않았어요"}
              </p>
            </div>
            {partnerPrayer && (
              <HeartButton
                type="prayer"
                id={partnerPrayer.id}
                size="sm"
                mine={!!prayerReactions?.some((r) => r.target_id === partnerPrayer.id && r.user_id === user.id)}
                theirs={false}
              />
            )}
          </div>
        )}

        <p className="mb-1.5 flex items-center justify-between px-1 text-xs font-semibold text-stone-400">
          <span>나 → {partner ? partnerName : "상대방"}</span>
          {myPrayer && prayerReactions?.some((r) => r.target_id === myPrayer.id && r.user_id !== user.id) && (
            <span className="text-brand-500">{josa(partnerName, "이/가")} ♥를 보냈어요</span>
          )}
        </p>
        <PrayerBox
          key={`${prayerDate} ${myPrayer?.content ?? ""}`}
          day={prayerDate}
          content={myPrayer?.content ?? null}
          placeholder={partner ? `${josa(partnerName, "을/를")} 위한 오늘의 기도` : "오늘의 기도"}
        />
      </Card>

      {/* 오늘의 질문 */}
      <Card id="question" className="scroll-mt-(--jump-top) bg-gradient-to-br from-white to-brand-50/60">
        <SectionTitle
          icon={<MessageCircleHeart className="size-4" />}
          action={
            <Link href="/question" className="-my-3 -mr-2 flex items-center rounded-full px-2 py-3 text-xs font-semibold text-stone-400 active:bg-brand-50">
              지난 질문 <ChevronRight className="size-3.5" />
            </Link>
          }
        >
          오늘의 질문
        </SectionTitle>
        <p className="mb-4 text-lg font-bold leading-snug text-stone-900">Q. {question}</p>
        <div className="flex flex-col gap-2">
          <AnswerBox
            key={myAnswer?.content ?? ""}
            day={today}
            content={myAnswer?.content ?? null}
            hint={
              partnerAnswered && !myAnswer ? (
                <p className="px-1 text-xs font-semibold text-brand-500">💌 {josa(partnerName, "이/가")} 먼저 답했어요! 답하면 볼 수 있어요.</p>
              ) : undefined
            }
          />
          {myAnswer && partner && (
            <div className="rounded-2xl bg-brand-50 px-4 py-3">
              <p className="text-[11px] font-semibold text-brand-500">{partnerName}의 답</p>
              <p className={cx("mt-0.5 whitespace-pre-wrap text-[15px] leading-6", partnerAnswer ? "text-stone-800" : "text-stone-400")}>
                {partnerAnswer?.content ?? "아직 답하지 않았어요. 답하면 알림이 가요."}
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* 최근 일기 */}
      <Card>
        <SectionTitle
          icon={<BookHeart className="size-4" />}
          action={
            <Link href="/diary/new" className="-my-1.5 flex items-center gap-1 rounded-full bg-brand-50 px-4 py-3 text-xs font-bold text-brand-600">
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
