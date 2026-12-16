import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { getPeople } from "@/lib/data";
import { daysAgoISO, timeAgo } from "@/lib/time";
import { Card, Empty, Loading, PageHeader, cx } from "@/components/ui";
import { ReadAllNotices } from "@/components/read-all-notices";

export default function Notices() {
  return (
    <>
      <PageHeader subtitle="최근 30일" title="새 소식 🔔" />
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { user, supabase } = await getPeople();
  const { data } = await supabase
    .from("notices")
    .select("id, title, body, url, created_at, read_at")
    .eq("to_id", user.id)
    .gte("created_at", daysAgoISO(30))
    .order("created_at", { ascending: false })
    .limit(60);
  const list = data ?? [];
  const unread = list.some((n) => !n.read_at);

  return (
    <>
      {unread && <ReadAllNotices />}
      {list.length === 0 ? (
        <Empty emoji="🔔" title="아직 새 소식이 없어요" desc="일기, 댓글, 기도, 마음 반응이 오면 여기에 모여요." />
      ) : (
        <Card className="p-2">
          <ul className="flex flex-col">
            {list.map((n) => (
              <li key={n.id}>
                <Link href={n.url || "/"} className="flex items-center gap-3 rounded-[20px] px-3 py-3 active:bg-brand-50/60">
                  <span className={cx("size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-brand-500")} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className={cx("truncate text-[15px]", n.read_at ? "font-medium text-stone-600" : "font-bold text-stone-900")}>{n.title}</p>
                    {n.body && <p className="truncate text-sm text-stone-500">{n.body}</p>}
                    <p className="mt-0.5 text-xs text-stone-400">{timeAgo(n.created_at)}</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-stone-300" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
