import { Suspense } from "react";
import { redirect } from "next/navigation";
import { displayName, getDotLines, getDots, getPeople } from "@/lib/data";
import { linesOf } from "@/lib/dot";
import { DotDecorate } from "@/components/dot-decorate";
import { DotLines } from "@/components/dot-lines";
import { Loading, PageHeader } from "@/components/ui";

export default function CharacterPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Character />
    </Suspense>
  );
}

async function Character() {
  const [{ me, partner }, { mine, partner: theirs }, lines] = await Promise.all([getPeople(), getDots(), getDotLines()]);
  if (!mine) redirect("/mood"); // 도트 친구가 없는 사람에게는 없는 화면
  return (
    <>
      <PageHeader subtitle="고르면 바로 저장돼요" title="캐릭터 꾸미기" />
      <DotDecorate dot={mine} emoji={me.mood_emoji} lines={linesOf(lines, me.id)}>
        <DotLines lines={lines} me={me.id} partnerId={partner?.id} partnerName={theirs && displayName(partner)} />
      </DotDecorate>
    </>
  );
}
