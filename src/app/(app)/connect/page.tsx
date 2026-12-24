import { Suspense } from "react";
import { HeartHandshake, KeyRound } from "lucide-react";
import { getPeople, displayName } from "@/lib/data";
import { EnterCode, InviteCode, LeaveCouple } from "@/components/couple-connect";
import { Card, Loading, PageHeader, SectionTitle } from "@/components/ui";

export default function ConnectPage({ searchParams }: PageProps<"/connect">) {
  return (
    <>
      <PageHeader subtitle="둘만의 공간" title="커플 연결" />
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/connect">, "searchParams">) {
  const [{ me, partner, supabase }, { code, r }] = await Promise.all([getPeople(), searchParams]);
  if (partner) {
    return (
      <>
        <Card className="text-center">
          <p className="text-4xl">💞</p>
          <p className="mt-2 text-lg font-bold text-stone-900">
            {displayName(me)} <span className="text-brand-500">♥ {displayName(partner)}</span>
          </p>
          <p className="mt-1 text-sm text-stone-500">함께 쓰는 기록은 둘만 볼 수 있어요.</p>
        </Card>
        <LeaveCouple partnerName={displayName(partner)} />
      </>
    );
  }
  const { data: mine } = await supabase.rpc("my_invite_code");
  return (
    <>
      <Card>
        <SectionTitle icon={<KeyRound className="size-4" />}>상대의 코드를 받았어요</SectionTitle>
        <EnterCode initial={typeof code === "string" ? code.slice(0, 20) : ""} failed={typeof r === "string" ? r : undefined} />
      </Card>
      <Card>
        <SectionTitle icon={<HeartHandshake className="size-4" />}>내가 초대할래요</SectionTitle>
        {typeof mine === "string" ? <InviteCode code={mine} /> : <p className="text-sm text-stone-500">코드를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>}
      </Card>
      <p className="break-keep px-2 text-center text-xs leading-5 text-stone-500">
        혼자 쓰는 동안 올린 ‘함께 보기’ 일기와 마음, 기도, 질문의 답, 위시, 일정도 연결하면 상대에게 보여요. ‘나만 보기’ 일기와 노트는 보이지 않아요.
      </p>
    </>
  );
}
