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
import { Card, Empty, Loading, PageHeader, Segments } from "@/components/ui";

const KINDS = {
  place: { label: "가고 싶은 곳", emoji: "📍", placeholder: "예: 성수 ○○카페", shared: true, done: "다녀왔어요" },
  food: { label: "먹고 싶은 것", emoji: "🍜", placeholder: "예: 을지로 노가리", shared: true, done: "먹었어요" },
  gift: { label: "받고 싶은 선물", emoji: "🎁", placeholder: "예: 핸드크림", shared: false, done: "받았어요" },
  like: { label: "좋아하는 것", emoji: "💗", placeholder: "예: 딸기 케이크", shared: false, done: "" },
} as const;
type Kind = keyof typeof KINDS;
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

type Wish = { id: string; author_id: string; title: string; url: string | null; memo: string | null; done: boolean; visited_on: string | null };

async function Wishes({ searchParams }: PageProps<"/wish">) {
  const { kind: raw } = await searchParams;
  if (raw === "memories") return <Memories />;
  const kind: Kind = typeof raw === "string" && raw in KINDS ? (raw as Kind) : "place";
  const meta = KINDS[kind];
  const { user, partner, supabase } = await getPeople();
  const partnerName = displayName(partner);

  const { data } = await supabase
    .from("wishes")
    .select("id, author_id, title, url, memo, done, visited_on")
    .eq("kind", kind)
    .order("done")
    .order("created_at", { ascending: false });
  const wishes = (data ?? []) as Wish[];

  const groups: { title: string; items: Wish[]; hideEmpty?: boolean }[] = meta.shared
    ? [
        { title: "", items: wishes.filter((w) => !w.done) },
        { title: `✅ ${meta.done}`, items: wishes.filter((w) => w.done), hideEmpty: true },
      ]
    : [
        ...(partner ? [{ title: `${partnerName}의 ${meta.label}`, items: wishes.filter((w) => w.author_id !== user.id) }] : []),
        { title: `나의 ${meta.label}`, items: wishes.filter((w) => w.author_id === user.id) },
      ];

  return (
    <>
      <WishTabs active={kind} />

      <WishAdd key={kind} kind={kind} label={meta.label} emoji={meta.emoji} placeholder={meta.placeholder} />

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
          groups={groups.map((g) => ({
            ...g,
            items: g.items.map((w) => ({
              id: w.id,
              title: w.title,
              url: w.url,
              urlLabel: w.url ? linkLabel(w.url) : null,
              memo: w.memo,
              done: w.done,
              mine: w.author_id === user.id,
              by: meta.shared && partner ? `${w.author_id === user.id ? "내가" : josa(partnerName, "이/가")} 추가` : null,
              visited: w.done && w.visited_on ? `${formatDay(w.visited_on)} ${meta.done}` : null,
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
    .select("id, kind, title, url, review, photos, visited_on, done_at")
    .in("kind", ["place", "food"])
    .eq("done", true)
    .order("visited_on", { ascending: false, nullsFirst: false })
    .order("done_at", { ascending: false });
  const items = data ?? [];
  const urls = await signPhotos(supabase, items.flatMap((w) => w.photos ?? []));
  return (
    <>
      <WishTabs active="memories" />
      {items.length === 0 ? (
        <Empty emoji="📸" title="아직 추억이 없어요" desc="가고 싶은 곳을 눌러 다녀왔어요로 바꾸면 사진과 후기를 남길 수 있어요." />
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((w) => (
            <li key={w.id}>
              <Card className="p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-lg">{w.kind === "place" ? "📍" : "🍜"}</span>
                  <p className="min-w-0 flex-1 truncate font-bold text-stone-900">{w.title}</p>
                  <span className="text-xs text-stone-400">{w.visited_on ? formatDay(w.visited_on) : ""}</span>
                </div>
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
      )}
    </>
  );
}
