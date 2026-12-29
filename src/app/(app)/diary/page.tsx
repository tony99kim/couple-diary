import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Lock, MessageCircle, PenLine, Users } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { formatDate, formatMonth, monthRange, parseMonth, timeAgo, todayKST } from "@/lib/time";
import { MonthPages } from "@/components/month-nav";
import { signPhotos } from "@/lib/photos";
import { Badge, Card, Empty, LinkButton, Loading, PageHeader, cx } from "@/components/ui";
import { Segments } from "@/components/segments";

// 하단 메뉴를 오갈 때 30초 안에 본 화면은 기다리지 않고 바로 보여 줘요. 저장하거나 상대가 바꾸면 바로 새로 불러와요 (live-refresh.tsx).
export const unstable_dynamicStaleTime = 30;

export default function DiaryList(props: PageProps<"/diary">) {
  return (
    <>
      <PageHeader
        subtitle="서로의 하루"
        title="교환일기"
        action={
          <LinkButton href="/diary/new">
            <PenLine className="size-4" /> 쓰기
          </LinkButton>
        }
      />
      <Suspense fallback={<Loading />}>
        <List {...props} />
      </Suspense>
    </>
  );
}

const PAGE_SIZE = 15;

const FILTERS = ["all", "partner", "mine", "private", "draft"] as const;
type Filter = (typeof FILTERS)[number];

async function List({ searchParams }: PageProps<"/diary">) {
  const { f, page: pageParam, m } = await searchParams;
  const { user, partner, supabase } = await getPeople();
  const month = parseMonth(m);
  const isCurMonth = month === todayKST().slice(0, 7);
  const { startISO, endISO } = monthRange(month);
  const page = Math.max(1, Number(pageParam) || 1);
  const filter: Filter = FILTERS.includes(f as Filter) ? (f as Filter) : "all";
  const partnerName = displayName(partner);

  let q = supabase
    .from("diaries")
    .select("id, title, content, author_id, is_private, is_draft, created_at, updated_at, photos, comments(count)", { count: "exact" })
    .order(filter === "draft" ? "updated_at" : "created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (filter === "draft") q = q.eq("is_draft", true).eq("author_id", user.id);
  else {
    q = q.eq("is_draft", false).gte("created_at", startISO).lt("created_at", endISO);
    if (filter === "mine") q = q.eq("author_id", user.id);
    if (filter === "partner") q = q.neq("author_id", user.id);
    if (filter === "private") q = q.eq("is_private", true).eq("author_id", user.id);
  }
  const [{ data: diaries, count: total }, { count: draftCount }] = await Promise.all([
    q,
    supabase.from("diaries").select("id", { count: "exact", head: true }).eq("is_draft", true).eq("author_id", user.id),
  ]);

  // 이 달이 비어 있으면(매달 1일처럼) 그 전에 쓴 가장 가까운 달로 갈 수 있게
  let beforeMonth: string | null = null;
  if (filter !== "draft" && !diaries?.length) {
    let b = supabase.from("diaries").select("created_at").eq("is_draft", false).lt("created_at", startISO);
    if (filter === "partner") b = b.neq("author_id", user.id);
    else if (filter !== "all") b = b.eq("author_id", user.id);
    if (filter === "private") b = b.eq("is_private", true);
    const { data: last } = await b.order("created_at", { ascending: false }).limit(1);
    if (last?.[0]) beforeMonth = todayKST(new Date(last[0].created_at)).slice(0, 7);
  }

  const thumbs = await signPhotos(
    supabase,
    (diaries ?? []).map((d) => d.photos?.[0]).filter(Boolean) as string[],
  );

  const listHref = (fl: Filter, mo: string, n = 1) => {
    const sp = new URLSearchParams();
    if (fl !== "all") sp.set("f", fl);
    if (fl !== "draft" && mo !== todayKST().slice(0, 7)) sp.set("m", mo);
    if (n > 1) sp.set("page", String(n));
    const qs = sp.toString();
    return qs ? `/diary?${qs}` : "/diary";
  };
  const seg = (key: Filter, label: string) => ({ href: listHref(key, month), label, active: filter === key });
  const pages = Math.max(1, Math.ceil((total ?? 0) / PAGE_SIZE));
  const pageHref = (n: number) => listHref(filter, month, n);

  const list = (
    <>
      {!diaries?.length ? (
        <Empty
          emoji={filter === "draft" ? "✏️" : "📔"}
          title={filter === "draft" ? "쓰다 만 일기가 없어요" : isCurMonth ? "이번 달 일기가 아직 없어요" : `${formatMonth(month)}엔 일기가 없어요`}
          desc={isCurMonth || filter === "draft" ? "오늘 하루를 적어 볼까요?" : "다른 달을 넘겨 보세요."}
          action={
            <div className="flex flex-col items-center gap-2">
              {(isCurMonth || filter === "draft") && <LinkButton href="/diary/new">일기 쓰기</LinkButton>}
              {beforeMonth && (
                <LinkButton href={listHref(filter, beforeMonth)} variant="ghost">
                  {formatMonth(beforeMonth)} 일기 보기
                </LinkButton>
              )}
            </div>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {diaries.map((d) => {
            const mine = d.author_id === user.id;
            const count = (d.comments as unknown as { count: number }[])[0]?.count ?? 0;
            const href = d.is_draft ? `/diary/new?draft=${d.id}` : `/diary/${d.id}${filter === "all" ? "" : `?f=${filter}`}`;
            return (
              <li key={d.id}>
                <Link href={href} className="block transition active:scale-[0.99]">
                  <Card className={cx("p-4", !mine && "bg-gradient-to-br from-brand-50/80 to-white")}>
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className={cx(
                          "flex size-7 items-center justify-center rounded-full text-xs font-bold",
                          mine ? "bg-stone-100 text-stone-500" : "bg-brand-100 text-brand-600",
                        )}
                      >
                        {(mine ? "나" : partnerName).slice(0, 1)}
                      </span>
                      <span className="text-sm font-semibold text-stone-600">{mine ? "나" : partnerName}</span>
                      <span className="text-xs text-stone-400">· {d.is_draft ? `${timeAgo(d.updated_at)} 저장` : formatDate(d.created_at)}</span>
                      <span className="ml-auto">
                        {d.is_draft ? (
                          <Badge tone="amber">임시저장</Badge>
                        ) : d.is_private ? (
                          <Badge tone="stone">
                            <Lock className="size-3" /> 나만
                          </Badge>
                        ) : mine ? (
                          <Badge>
                            <Users className="size-3" /> 함께
                          </Badge>
                        ) : null}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <div className="min-w-0 flex-1">
                        {d.title && <p className="font-bold text-stone-900">{d.title}</p>}
                        <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[15px] leading-6 text-stone-600">{d.content || "(내용 없음)"}</p>
                      </div>
                      {d.photos?.[0] && thumbs[d.photos[0]] && (
                        <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`${thumbs[d.photos[0]]}?s=thumb`} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                          {d.photos.length > 1 && (
                            <span className="absolute bottom-1 right-1 rounded-full bg-black/50 px-1.5 text-[10px] font-bold text-onbrand">+{d.photos.length - 1}</span>
                          )}
                        </div>
                      )}
                    </div>
                    {count > 0 && (
                      <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-brand-500">
                        <MessageCircle className="size-3.5" /> 댓글 {count}
                      </p>
                    )}
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && <Pager page={page} pages={pages} href={pageHref} />}
    </>
  );

  return (
    <>
      <Segments
        items={[
          seg("all", "전체"),
          ...(partner ? [seg("partner", partnerName)] : []),
          seg("mine", "나"),
          seg("private", "🔒 나만 보기"),
          ...(draftCount ? [seg("draft", `✏️ 임시저장 ${draftCount}`)] : []),
        ]}
      />

      {filter === "draft" ? (
        list
      ) : (
        <MonthPages month={month} href={(mo) => listHref(filter, mo)} className="flex flex-col gap-5">
          {list}
        </MonthPages>
      )}
    </>
  );
}

/** 페이지 번호: 지금 페이지 앞뒤로 2개씩 보여요 */
function Pager({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  const from = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => from + i);
  const arrow = "flex size-10 items-center justify-center rounded-full text-stone-500";
  return (
    <nav aria-label="페이지" className="flex items-center justify-center gap-1 pt-1">
      {page > 1 ? (
        <Link href={href(page - 1)} aria-label="이전 페이지" className={cx(arrow, "active:bg-brand-50")}>
          <ChevronLeft className="size-5" />
        </Link>
      ) : (
        <span className={cx(arrow, "opacity-30")}>
          <ChevronLeft className="size-5" />
        </span>
      )}
      {nums.map((n) => (
        <Link
          key={n}
          href={href(n)}
          aria-current={n === page ? "page" : undefined}
          className={cx(
            "flex size-10 items-center justify-center rounded-full text-sm font-semibold",
            n === page ? "bg-brand-500 text-onbrand" : "text-stone-500 active:bg-brand-50",
          )}
        >
          {n}
        </Link>
      ))}
      {page < pages ? (
        <Link href={href(page + 1)} aria-label="다음 페이지" className={cx(arrow, "active:bg-brand-50")}>
          <ChevronRight className="size-5" />
        </Link>
      ) : (
        <span className={cx(arrow, "opacity-30")}>
          <ChevronRight className="size-5" />
        </span>
      )}
    </nav>
  );
}
