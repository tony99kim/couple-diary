import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getDots, getPeople } from "@/lib/data";
import { DotDecorate } from "@/components/dot-decorate";
import { Loading, PageHeader } from "@/components/ui";

export default function CharacterPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Character />
    </Suspense>
  );
}

async function Character() {
  const [{ me }, { mine }] = await Promise.all([getPeople(), getDots()]);
  if (!mine) redirect("/mood"); // 도트 친구가 없는 사람에게는 없는 화면
  return (
    <>
      <PageHeader subtitle="고르면 바로 저장돼요" title="캐릭터 꾸미기" />
      <DotDecorate dot={mine} emoji={me.mood_emoji} />
    </>
  );
}
