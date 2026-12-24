import { Suspense } from "react";
import { getPeople } from "@/lib/data";
import { daysAgoISO } from "@/lib/time";
import { Loading, PageHeader } from "@/components/ui";
import { NoticeList } from "@/components/notice-list";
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
      <NoticeList list={list} />
    </>
  );
}
