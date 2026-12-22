import Link from "next/link";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { formatDay } from "@/lib/time";
import { signPhotos } from "@/lib/photos";
import { PhotoGrid } from "@/components/photo-grid";
import { WishList } from "@/components/wish-list";
import { WishAdd } from "@/components/wish-add";
import { linkLabel } from "@/lib/link-label";
import { PRICES, WISH_KINDS, isPrice, isWishKind, type WishKind } from "@/lib/wish";
import { Badge, Card, Empty, Loading, PageHeader, Segments } from "@/components/ui";
import { Stars } from "@/components/stars";

const KINDS = WISH_KINDS;
type Kind = WishKind;
type Tab = Kind | "memories";

export default function WishPage(props: PageProps<"/wish">) {
  return (
    <>
      <PageHeader subtitle="까먹지 말자" title="우리 위시리스트" />
      <Suspense fallback={<Loading />}>
        <Wishes {...props} />
      </Suspense>
    </>
  );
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
  if (raw === "memories") return <Memories />;
  const kind: Kind = isWishKind(raw) ? raw : "place";
  const meta = KINDS[kind];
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
        { title: kind === "food" ? "🔁 또 먹고 싶어요" : "🔁 또 가고 싶어요", items: wishes.filter((w) => w.done && w.again), hideEmpty: true },
        { title: `✅ ${meta.done}`, items: wishes.filter((w) => w.done && !w.again), hideEmpty: true },
      ]
    : [
        ...(partner ? [{ title: `${partnerName}의 ${meta.label}`, items: wishes.filter((w) => w.author_id !== user.id) }] : []),
        { title: `나의 ${meta.label}`, items: wishes.filter((w) => w.author_id === user.id) },
      ];

  return (
    <>
      <WishTabs active={kind} />

      <WishAdd key={kind} kind={kind} />

      {wishes.length === 0 && (
        <Empty
          emoji={meta.emoji}
          title={`아직 ${meta.label}이 없어요`}
          desc={kind === "place" || kind === "food" ? "인스타에서 본 곳, DM 대신 여기 적어 두세요." : `${josa(partner ? partnerName : "상대방", "이/가")} 볼 수 있게 적어 두세요.`}
        />
      )}

      {wishes.length > 0 && (
        <WishList
          kind={kind}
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

function WishTabs({ active }: { active: Tab }) {
  return (
    <Segments
      items={[
        ...(Object.keys(KINDS) as Kind[]).map((k) => ({
          href: `/wish?kind=${k}`,
          label: `${KINDS[k].emoji} ${KINDS[k].label}`,
          active: k === active,
        })),
        { href: "/wish?kind=memories", label: "📸 우리 추억", active: active === "memories" },
      ]}
    />
  );
}

async function Memories() {
  const { supabase } = await getPeople();
  const { data } = await supabase
    .from("wishes")
    .select("id, kind, title, url, review, photos, visited_on, done_at, rating, again")
    .in("kind", ["place", "food"])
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
              <span className="text-xs font-semibold text-stone-400">{m.items.length}곳</span>
            </h2>
            <ul className="flex flex-col gap-4">
              {m.items.map((w) => (
                <li key={w.id}>
                  <Card className="p-4">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-lg">{w.kind === "place" ? "📍" : "🍜"}</span>
                      <p className="min-w-0 flex-1 truncate font-bold text-stone-900">{w.title}</p>
                      <span className="text-xs text-stone-400">{w.visited_on ? formatDay(w.visited_on) : ""}</span>
                    </div>
                    {(w.rating || w.again) && (
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        {w.rating ? <Stars value={w.rating} /> : null}
                        {w.again && <Badge>🔁 또 {w.kind === "food" ? "먹고" : "가고"} 싶어요</Badge>}
                      </div>
                    )}
                    <PhotoGrid urls={(w.photos ?? []).map((p: string) => urls[p]).filter(Boolean)} />
                    {w.review && <p className="mt-3 whitespace-pre-wrap text-[15px] leading-6 text-stone-700">{w.review}</p>}
                    <div className="mt-3 flex justify-end">
                      <Link href={`/wish/${w.id}`} className="text-xs font-semibold text-stone-400">
                        기록 고치기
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
