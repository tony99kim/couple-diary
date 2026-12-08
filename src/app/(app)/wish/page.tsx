import Link from "next/link";
import { Suspense } from "react";
import { getPeople, displayName } from "@/lib/data";
import { addWish, deleteWish, toggleWish } from "@/app/actions";
import { Button, Card, Loading, PageTitle, inputClass } from "@/components/ui";

const KINDS = {
  place: { label: "가고 싶은 곳", emoji: "📍", placeholder: "예: 성수 ○○카페", shared: true },
  food: { label: "먹고 싶은 것", emoji: "🍜", placeholder: "예: 을지로 노가리", shared: true },
  gift: { label: "받고 싶은 선물", emoji: "🎁", placeholder: "예: 핸드크림", shared: false },
  like: { label: "좋아하는 것", emoji: "💗", placeholder: "예: 딸기 케이크", shared: false },
} as const;
type Kind = keyof typeof KINDS;

export default function WishPage(props: PageProps<"/wish">) {
  return (
    <>
      <PageTitle>📍 우리 위시리스트</PageTitle>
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
};

async function Wishes({ searchParams }: PageProps<"/wish">) {
  const { kind: raw } = await searchParams;
  const kind: Kind = typeof raw === "string" && raw in KINDS ? (raw as Kind) : "place";
  const meta = KINDS[kind];
  const { user, partner, supabase } = await getPeople();

  const { data } = await supabase
    .from("wishes")
    .select("id, author_id, title, url, memo, done")
    .eq("kind", kind)
    .order("done")
    .order("created_at", { ascending: false });
  const wishes = (data ?? []) as Wish[];

  const groups: { title: string; items: Wish[] }[] = meta.shared
    ? [
        { title: "", items: wishes.filter((w) => !w.done) },
        { title: kind === "place" ? "✅ 다녀왔어요" : "✅ 먹었어요", items: wishes.filter((w) => w.done) },
      ]
    : [
        { title: `${displayName(partner)}의 ${meta.label}`, items: wishes.filter((w) => w.author_id !== user.id) },
        { title: `나의 ${meta.label}`, items: wishes.filter((w) => w.author_id === user.id) },
      ];

  return (
    <>
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 shadow-sm">
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <Link
            key={k}
            href={`/wish?kind=${k}`}
            className={`rounded-xl py-2 text-center text-xs ${k === kind ? "bg-rose-400 font-semibold text-white" : "text-stone-500"}`}
          >
            <span className="block text-lg">{KINDS[k].emoji}</span>
            {KINDS[k].label}
          </Link>
        ))}
      </div>

      <Card>
        <form action={addWish} className="flex flex-col gap-2">
          <input type="hidden" name="kind" value={kind} />
          <input name="title" required placeholder={meta.placeholder} className={inputClass} />
          <input name="url" type="url" placeholder="인스타·지도 링크 (선택)" className={inputClass} />
          <input name="memo" placeholder="메모 (선택)" className={inputClass} />
          <Button>{meta.emoji} 추가</Button>
        </form>
      </Card>

      {groups.map((g, i) =>
        g.items.length === 0 && (!g.title || g.title.startsWith("✅")) ? null : (
          <section key={i} className="flex flex-col gap-2">
            {g.title && <h2 className="px-1 text-sm font-semibold text-stone-500">{g.title}</h2>}
            {g.items.length === 0 && <p className="px-1 text-sm text-stone-400">아직 없어요</p>}
            {g.items.map((w) => (
              <Card key={w.id} className={`flex items-start gap-3 ${w.done ? "opacity-50" : ""}`}>
                <form action={toggleWish}>
                  <input type="hidden" name="id" value={w.id} />
                  <input type="hidden" name="done" value={String(w.done)} />
                  <button aria-label="완료 표시" className="text-xl">{w.done ? "✅" : "⬜️"}</button>
                </form>
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${w.done ? "line-through" : ""}`}>{w.title}</p>
                  {w.memo && <p className="text-sm text-stone-500">{w.memo}</p>}
                  {w.url && (
                    <a href={w.url} target="_blank" rel="noreferrer" className="block truncate text-sm text-rose-400">
                      🔗 {w.url.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                  )}
                  {meta.shared && (
                    <p className="text-xs text-stone-400">{w.author_id === user.id ? "내가" : `${displayName(partner)}가`} 추가</p>
                  )}
                </div>
                {w.author_id === user.id && (
                  <form action={deleteWish}>
                    <input type="hidden" name="id" value={w.id} />
                    <button className="text-xs text-stone-300">삭제</button>
                  </form>
                )}
              </Card>
            ))}
          </section>
        ),
      )}
    </>
  );
}
