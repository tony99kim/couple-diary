import { Suspense } from "react";
import { Check, ExternalLink, MapPin, Plus, Trash2 } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { josa } from "@/lib/josa";
import { addWish, deleteWish, toggleWish } from "@/app/actions";
import { Button, Card, Empty, Loading, PageHeader, Segments, cx, inputClass } from "@/components/ui";

const KINDS = {
  place: { label: "가고 싶은 곳", emoji: "📍", placeholder: "예: 성수 ○○카페", shared: true, done: "다녀왔어요" },
  food: { label: "먹고 싶은 것", emoji: "🍜", placeholder: "예: 을지로 노가리", shared: true, done: "먹었어요" },
  gift: { label: "받고 싶은 선물", emoji: "🎁", placeholder: "예: 핸드크림", shared: false, done: "받았어요" },
  like: { label: "좋아하는 것", emoji: "💗", placeholder: "예: 딸기 케이크", shared: false, done: "" },
} as const;
type Kind = keyof typeof KINDS;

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

type Wish = { id: string; author_id: string; title: string; url: string | null; memo: string | null; done: boolean };

function linkLabel(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("instagram")) return "인스타그램에서 보기";
    if (host.includes("naver")) return "네이버 지도에서 보기";
    if (host.includes("kakao")) return "카카오맵에서 보기";
    if (host.includes("google")) return "구글 지도에서 보기";
    if (host.includes("youtube") || host.includes("youtu.be")) return "유튜브에서 보기";
    return host;
  } catch {
    return "링크 열기";
  }
}

async function Wishes({ searchParams }: PageProps<"/wish">) {
  const { kind: raw } = await searchParams;
  const kind: Kind = typeof raw === "string" && raw in KINDS ? (raw as Kind) : "place";
  const meta = KINDS[kind];
  const { user, partner, supabase } = await getPeople();
  const partnerName = displayName(partner);

  const { data } = await supabase
    .from("wishes")
    .select("id, author_id, title, url, memo, done")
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
      <Segments
        items={(Object.keys(KINDS) as Kind[]).map((k) => ({
          href: `/wish?kind=${k}`,
          label: `${KINDS[k].emoji} ${KINDS[k].label}`,
          active: k === kind,
        }))}
      />

      <details className="group rounded-[28px] bg-white/90 shadow-soft ring-1 ring-brand-100/60 open:p-5">
        <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-[28px] py-4 font-semibold text-brand-600 group-open:mb-3 group-open:justify-start group-open:py-0 group-open:text-stone-700 [&::-webkit-details-marker]:hidden">
          <Plus className="size-5" /> {meta.label} 추가하기
        </summary>
        <form action={addWish} className="flex flex-col gap-2">
          <input type="hidden" name="kind" value={kind} />
          <input name="title" required placeholder={meta.placeholder} className={inputClass} />
          <input name="url" type="url" placeholder="인스타·지도 링크 붙여넣기 (선택)" className={inputClass} />
          <input name="memo" placeholder="메모 (선택)" className={inputClass} />
          <Button size="lg" className="mt-1">
            {meta.emoji} 추가
          </Button>
        </form>
      </details>

      {wishes.length === 0 && (
        <Empty
          emoji={meta.emoji}
          title={`아직 ${meta.label}이 없어요`}
          desc={kind === "place" || kind === "food" ? "인스타에서 본 곳, DM 대신 여기 적어 두세요." : `${josa(partner ? partnerName : "상대방", "이/가")} 볼 수 있게 적어 두세요.`}
        />
      )}

      {wishes.length > 0 &&
        groups.map((g, i) =>
          g.items.length === 0 && g.hideEmpty ? null : (
            <section key={i} className="flex flex-col gap-2.5">
              {g.title && <h2 className="px-1 text-sm font-bold text-stone-500">{g.title}</h2>}
              {g.items.length === 0 && <p className="px-1 text-sm text-stone-400">아직 없어요</p>}
              {g.items.map((w) => (
                <Card key={w.id} className={cx("flex items-start gap-3 p-4", w.done && "opacity-60")}>
                  {kind !== "like" && (
                    <form action={toggleWish}>
                      <input type="hidden" name="id" value={w.id} />
                      <input type="hidden" name="done" value={String(w.done)} />
                      <button
                        aria-label={w.done ? "완료 취소" : "완료로 표시"}
                        className={cx(
                          "mt-0.5 flex size-7 items-center justify-center rounded-full ring-2 transition",
                          w.done ? "bg-brand-500 text-white ring-brand-500" : "text-transparent ring-brand-200",
                        )}
                      >
                        <Check className="size-4" strokeWidth={3} />
                      </button>
                    </form>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className={cx("font-semibold text-stone-800", w.done && "line-through")}>{w.title}</p>
                    {w.memo && <p className="mt-0.5 text-sm text-stone-500">{w.memo}</p>}
                    {w.url && (
                      <a
                        href={w.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-600"
                      >
                        {kind === "place" ? <MapPin className="size-3.5 shrink-0" /> : <ExternalLink className="size-3.5 shrink-0" />}
                        <span className="truncate">{linkLabel(w.url)}</span>
                      </a>
                    )}
                    {meta.shared && partner && (
                      <p className="mt-1.5 text-[11px] text-stone-400">{w.author_id === user.id ? "내가" : josa(partnerName, "이/가")} 추가</p>
                    )}
                  </div>
                  {w.author_id === user.id && (
                    <form action={deleteWish}>
                      <input type="hidden" name="id" value={w.id} />
                      <button aria-label="삭제" className="p-1 text-stone-300">
                        <Trash2 className="size-4" />
                      </button>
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
