import { Suspense } from "react";
import { parseShared } from "@/lib/wish";
import { ShareAdd } from "@/components/share-add";
import { Loading, PageHeader } from "@/components/ui";

/**
 * 다른 앱(인스타·네이버 지도·카카오맵)에서 "공유 → 오늘의 우리"를 누르면 오는 화면이에요.
 * 안드로이드에서 앱을 설치했을 때만 공유 목록에 보여요 (manifest의 share_target).
 */
export default function SharePage(props: PageProps<"/wish/share">) {
  return (
    <>
      <PageHeader subtitle="공유받은 링크" title="위시에 담기" />
      <Suspense fallback={<Loading />}>
        <Shared {...props} />
      </Suspense>
    </>
  );
}

async function Shared({ searchParams }: PageProps<"/wish/share">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const { url, title } = parseShared(`${one(sp.text)}\n${one(sp.url)}`, one(sp.title));
  return <ShareAdd initial={{ title, url }} />;
}
