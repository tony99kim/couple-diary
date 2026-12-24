import { Suspense } from "react";
import { WISH_KINDS, parseShared, wishMeta, type BuiltinWishKind } from "@/lib/wish";
import { getWishTabs } from "@/lib/wish-tabs";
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
  const { custom, tabs } = await getWishTabs();
  // 내가 정한 순서대로, 숨긴 분류는 빼고 (담을 수 있는 분류를 다 숨겼으면 기본 분류를 보여 줘요)
  const pick = (keys: string[]) =>
    keys.flatMap((key) => {
      const meta = wishMeta(key, custom);
      return meta ? [{ key, meta }] : [];
    });
  const shown = pick(tabs.filter((t) => !t.hidden).map((t) => t.key));
  return <ShareAdd initial={{ title, url }} kinds={shown.length > 0 ? shown : pick(Object.keys(WISH_KINDS) as BuiltinWishKind[])} />;
}
