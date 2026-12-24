import Link from "next/link";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { formatDay, todayKST } from "@/lib/time";
import { signPhotos } from "@/lib/photos";
import { PhotoGrid } from "@/components/photo-grid";
import { WishList } from "@/components/wish-list";
import { WishAdd } from "@/components/wish-add";
import { linkLabel } from "@/lib/link-label";
import { PERSONAL_KINDS, PRICES, WISH_KINDS, isBuiltinWishKind, isPrice, wishMeta } from "@/lib/wish";
import { getWishTabs } from "@/lib/wish-tabs";
import { WishKindsButton } from "@/components/wish-kinds";
import { Badge, Card, Empty, LinkButton, Loading, PageHeader } from "@/components/ui";
import { Segments } from "@/components/segments";
import { cleanItems, dayDate, daysLabel, planRoute } from "@/lib/plan";
import { milestoneList } from "@/lib/together";
import { PlanMonth } from "@/components/plan-calendar";
import { Tip } from "@/components/tip";
import { Stars } from "@/components/stars";

export default function WishPage(props: PageProps<"/wish">) {
  return (
    <>
      <PageHeader
        subtitle="까먹지 말자"
        title="우리 위시리스트"
        action={
          <Suspense fallback={null}>
            <KindsButton />
          </Suspense>
        }
      />
      <Suspense fallback={<Loading />}>
        <Wishes {...props} />
      </Suspense>
    </>
  );
}

async function KindsButton() {
  const { tabs } = await getWishTabs();
  return <WishKindsButton tabs={tabs} />;
}

type Wish = {
  id: string;
  author_id: string;
  title: string;
  url: string | null;
  memo: string | null;
  done: boolean;
  visited_on: string | null;
  area: string | null;
  liked_at: string | null;
  price: number | null;
  rating: number | null;
  again: boolean;
  trip: boolean;
};

async function Wishes({ searchParams }: PageProps<"/wish">) {
  const { kind: raw } = await searchParams;
  const { custom, tabs } = await getWishTabs();
  // 고른 탭이 없거나 그사이 지워진 분류면 내 첫 번째 탭을 열어요
  const known = typeof raw === "string" && tabs.some((t) => t.key === raw);
  const kind = known ? raw : (tabs.find((t) => !t.hidden) ?? tabs[0]).key;
  if (kind === "memories") return <Memories />;
  if (kind === "plan") return <Plans />;
  const meta = wishMeta(kind, custom) ?? WISH_KINDS.place;
  const located = kind === "place" || kind === "food";
  const { user, partner, supabase } = await getPeople();
  const partnerName = displayName(partner);

  const [{ data }, { data: reserved }] = await Promise.all([
    supabase
      .from("wishes")
      .select("id, author_id, title, url, memo, done, visited_on, area, liked_at, price, rating, again, trip")
      .eq("kind", kind)
      .order("done")
      .order("created_at", { ascending: false }),
    kind === "gift" ? supabase.from("gift_reservations").select("wish_id") : Promise.resolve({ data: [] as { wish_id: string }[] }),
  ]);
  const wishes = (data ?? []) as Wish[];
  const mineReserved = new Set((reserved ?? []).map((r) => r.wish_id));
  // 둘 다 원하는 것(♥)을 위로
  const liked = (a: Wish, b: Wish) => Number(!!b.liked_at) - Number(!!a.liked_at);

  const groups: { title: string; items: Wish[]; hideEmpty?: boolean }[] = meta.shared
    ? [
        { title: "", items: wishes.filter((w) => !w.done).sort(liked) },
        { title: `🔁 또 ${meta.want} 싶어요`, items: wishes.filter((w) => w.done && w.again), hideEmpty: true },
        { title: `✅ ${meta.done}`, items: wishes.filter((w) => w.done && !w.again), hideEmpty: true },
      ]
    : [
        ...(partner ? [{ title: `${partnerName}의 ${meta.label}`, items: wishes.filter((w) => w.author_id !== user.id) }] : []),
        { title: `나의 ${meta.label}`, items: wishes.filter((w) => w.author_id === user.id) },
      ];

  return (
    <>
      <WishTabs active={kind} />

      <WishAdd key={kind} kind={kind} meta={meta} />

      {located && (
        <Tip id="wish-share" androidApp>
          인스타나 지도 앱에서 공유를 누르고 &lsquo;오늘의 우리&rsquo;를 고르면 여기에 바로 담겨요.
        </Tip>
      )}
      {kind === "gift" && partner && wishes.some((w) => w.author_id !== user.id && !w.done) && (
        <Tip id="gift-reserve">{partnerName}의 선물을 누르면 몰래 찜할 수 있어요. {partnerName}에게는 보이지 않아요.</Tip>
      )}

      {wishes.length === 0 && (
        <Empty
          emoji={meta.emoji}
          title={isBuiltinWishKind(kind) ? `아직 ${meta.label}이 없어요` : "아직 담은 게 없어요"}
          desc={located ? "인스타에서 본 곳, DM 대신 여기 적어 두세요." : meta.shared ? "같이 하고 싶은 걸 여기 모아 두세요." : `${josa(partner ? partnerName : "상대방", "이/가")} 볼 수 있게 적어 두세요.`}
        />
      )}

      {wishes.length > 0 && (
        <WishList
          kind={kind}
          meta={meta}
          partnerName={partner ? partnerName : null}
          groups={groups.map((g) => ({
            ...g,
            items: g.items.map((w) => ({
              id: w.id,
              title: w.title,
              url: w.url,
              urlLabel: w.url ? linkLabel(w.url) : null,
              memo: w.memo,
              done: w.done,
              by: meta.shared && partner ? `${w.author_id === user.id ? "내가" : josa(partnerName, "이/가")} 추가` : null,
              visited: w.done && w.visited_on ? `${formatDay(w.visited_on)} ${meta.done}` : null,
              mine: w.author_id === user.id,
              area: meta.shared ? w.area : null,
              liked: meta.shared && !!w.liked_at,
              price: kind === "gift" && isPrice(w.price) ? PRICES[w.price] : null,
              rating: w.done ? w.rating : null,
              reserved: mineReserved.has(w.id),
              trip: w.trip,
            })),
          }))}
        />
      )}
    </>
  );
}

/** 내가 정한 순서의 탭. 숨긴 탭도 알림이나 링크로 열었으면 그동안은 보여 줘요. */
async function WishTabs({ active }: { active: string }) {
  const { tabs } = await getWishTabs();
  return (
    <Segments
      items={tabs
        .filter((t) => !t.hidden || t.key === active)
        .map((t) => ({ href: `/wish?kind=${t.key}`, label: `${t.emoji} ${t.label}`, active: t.key === active }))}
    />
  );
}

async function Plans() {
  const { supabase } = await getPeople();
  const [{ data, error }, { data: together }] = await Promise.all([
    supabase.from("plans").select("id, title, start_on, days, items").order("created_at", { ascending: false }).limit(200),
    supabase.from("profiles").select("together_since").not("together_since", "is", null).limit(1),
  ]);
  const today = todayKST();
  const plans = (data ?? []).map((p) => ({ ...p, items: cleanItems(p.items), past: !!p.start_on && dayDate(p.start_on, p.days) < today }));
  const since = (together?.[0]?.together_since as string | undefined) ?? null;
  const milestones = since ? milestoneList(since, today, 1000, 1000).map(({ label, date }) => ({ label, date })) : [];
  const byDate = (a: string | null, b: string | null) => (a ?? "9999").localeCompare(b ?? "9999");
  const groups = [
    { title: "", items: plans.filter((p) => !p.past).sort((a, b) => byDate(a.start_on, b.start_on)) },
    { title: "지난 일정", items: plans.filter((p) => p.past).sort((a, b) => byDate(b.start_on, a.start_on)) },
  ].filter((g) => g.items.length > 0);
  const add = (
    <LinkButton href="/wish/plan/new" className="self-start">
      + 일정 만들기
    </LinkButton>
  );
  return (
    <>
      <WishTabs active="plan" />
      {error ? (
        <Empty emoji="🌙" title="일정을 불러오지 못했어요" desc="잠시 뒤 다시 열어 주세요." />
      ) : plans.length === 0 ? (
        <Empty emoji="🗓" title="아직 일정이 없어요" desc="적어 둔 글을 붙여넣으면 시간별로 나눠지고, 위시에 담은 곳을 골라 넣을 수도 있어요." action={add} />
      ) : (
        <>
          {add}
          <PlanMonth today={today} plans={plans.flatMap((p) => (p.start_on ? [{ id: p.id, title: p.title, start_on: p.start_on, days: p.days }] : []))} milestones={milestones} />
        </>
      )}
      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-3">
          {g.title && <h2 className="px-1 text-sm font-bold text-stone-500">{g.title}</h2>}
          <ul className="flex flex-col gap-3">
            {g.items.map((p) => (
              <li key={p.id}>
                <Link href={`/wish/plan/${p.id}`} className="block transition active:scale-[0.99]">
                  <Card className="flex flex-col gap-1.5">
                    <div className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 text-[16px] font-bold text-stone-900">{p.title}</p>
                      <Badge>{daysLabel(p.days)}</Badge>
                    </div>
                    <p className="text-xs font-semibold text-stone-500">{p.start_on ? formatDay(p.start_on) : "날짜 미정"}</p>
                    {p.items.length > 0 && <p className="line-clamp-2 text-sm leading-6 text-stone-500">{planRoute(p.items)}</p>}
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

async function Memories() {
  const { supabase } = await getPeople();
  const { custom } = await getWishTabs();
  const { data } = await supabase
    .from("wishes")
    .select("id, kind, title, url, review, photos, visited_on, done_at, rating, again")
    .not("kind", "in", PERSONAL_KINDS)
    .eq("done", true)
    .order("visited_on", { ascending: false, nullsFirst: false })
    .order("done_at", { ascending: false });
  const items = data ?? [];
  const urls = await signPhotos(supabase, items.flatMap((w) => w.photos ?? []));
  // 다녀온 달로 묶어요 ("2026년 12월")
  const months: { label: string; items: typeof items }[] = [];
  for (const w of items) {
    const day = (w.visited_on as string | null) ?? (w.done_at as string | null)?.slice(0, 10) ?? null;
    const label = day ? `${Number(day.slice(0, 4))}년 ${Number(day.slice(5, 7))}월` : "날짜 없음";
    const last = months[months.length - 1];
    if (last?.label === label) last.items.push(w);
    else months.push({ label, items: [w] });
  }
  return (
    <>
      <WishTabs active="memories" />
      {items.length === 0 ? (
        <Empty emoji="📸" title="아직 추억이 없어요" desc="가고 싶은 곳을 눌러 다녀왔어요로 바꾸면 사진과 후기를 남길 수 있어요." />
      ) : (
        months.map((m) => (
          <section key={m.label} className="flex flex-col gap-3">
            <h2 className="flex items-baseline gap-2 px-1 text-sm font-bold text-stone-500">
              {m.label}
              <span className="text-xs font-semibold text-stone-400">{m.items.length}개</span>
            </h2>
            <ul className="flex flex-col gap-4">
              {m.items.map((w) => (
                <li key={w.id}>
                  <Card className="p-4">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-lg">{wishMeta(w.kind, custom)?.emoji}</span>
                      <p className="min-w-0 flex-1 truncate font-bold text-stone-900">{w.title}</p>
                      <span className="text-xs text-stone-400">{w.visited_on ? formatDay(w.visited_on) : ""}</span>
                    </div>
                    {(w.rating || w.again) && (
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        {w.rating ? <Stars value={w.rating} /> : null}
                        {w.again && <Badge>🔁 또 {wishMeta(w.kind, custom)?.want} 싶어요</Badge>}
                      </div>
                    )}
                    <PhotoGrid urls={(w.photos ?? []).map((p: string) => urls[p]).filter(Boolean)} />
                    {w.review && <p className="mt-3 whitespace-pre-wrap text-[15px] leading-6 text-stone-700">{w.review}</p>}
                    <div className="mt-3 flex justify-end">
                      <Link href={`/wish/${w.id}`} className="text-xs font-semibold text-stone-400">
                        기록 수정
                      </Link>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}
