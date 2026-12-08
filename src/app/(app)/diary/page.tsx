import Link from "next/link";
import { Suspense } from "react";
import { Lock, MessageCircle, PenLine, Users } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { formatDate, timeAgo } from "@/lib/time";
import { signPhotos } from "@/lib/photos";
import { Badge, Card, Empty, LinkButton, Loading, PageHeader, Segments, cx } from "@/components/ui";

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

const FILTERS = ["all", "partner", "mine", "private", "draft"] as const;
type Filter = (typeof FILTERS)[number];

async function List({ searchParams }: PageProps<"/diary">) {
  const { f } = await searchParams;
  const filter: Filter = FILTERS.includes(f as Filter) ? (f as Filter) : "all";
  const { user, partner, supabase } = await getPeople();
  const partnerName = displayName(partner);

  let q = supabase
    .from("diaries")
    .select("id, title, content, author_id, is_private, is_draft, created_at, updated_at, photos, comments(count)")
    .order(filter === "draft" ? "updated_at" : "created_at", { ascending: false })
    .limit(100);
  if (filter === "draft") q = q.eq("is_draft", true).eq("author_id", user.id);
  else {
    q = q.eq("is_draft", false);
    if (filter === "mine") q = q.eq("author_id", user.id);
    if (filter === "partner") q = q.neq("author_id", user.id);
    if (filter === "private") q = q.eq("is_private", true).eq("author_id", user.id);
  }
  const [{ data: diaries }, { count: draftCount }] = await Promise.all([
    q,
    supabase.from("diaries").select("id", { count: "exact", head: true }).eq("is_draft", true).eq("author_id", user.id),
  ]);

  const thumbs = await signPhotos(
    supabase,
    (diaries ?? []).map((d) => d.photos?.[0]).filter(Boolean) as string[],
  );

  const seg = (key: Filter, label: string) => ({ href: key === "all" ? "/diary" : `/diary?f=${key}`, label, active: filter === key });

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

      {!diaries?.length ? (
        <Empty
          emoji={filter === "draft" ? "✏️" : "📔"}
          title={filter === "draft" ? "쓰다 만 일기가 없어요" : "아직 일기가 없어요"}
          desc="오늘 하루를 적어 볼까요?"
          action={<LinkButton href="/diary/new">일기 쓰기</LinkButton>}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {diaries.map((d) => {
            const mine = d.author_id === user.id;
            const count = (d.comments as unknown as { count: number }[])[0]?.count ?? 0;
            const href = d.is_draft ? `/diary/new?draft=${d.id}` : `/diary/${d.id}`;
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
                          <img src={thumbs[d.photos[0]]} alt="" className="size-full object-cover" />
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
    </>
  );
}
