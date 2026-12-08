import { Suspense } from "react";
import { getPeople } from "@/lib/data";
import { saveNickname } from "@/app/actions";
import { logout } from "@/app/login/actions";
import { PushToggle } from "@/components/push-toggle";
import { Button, Card, Loading, PageTitle, inputClass } from "@/components/ui";

export default function Settings() {
  return (
    <>
      <PageTitle>⚙️ 설정</PageTitle>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { me, user } = await getPeople();
  return (
    <>
      <Card>
        <h2 className="mb-2 font-semibold">내 이름</h2>
        <form action={saveNickname} className="flex gap-2">
          <input name="nickname" defaultValue={me.nickname ?? ""} required className={inputClass} />
          <Button>저장</Button>
        </form>
        <p className="mt-2 text-xs text-stone-400">상대방 화면에 이 이름으로 보여요.</p>
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold">알림</h2>
        <PushToggle />
      </Card>
      <Card>
        <p className="text-sm text-stone-500">{user.email}</p>
        <form action={logout} className="mt-2">
          <button className="text-sm text-stone-400 underline">로그아웃</button>
        </form>
      </Card>
    </>
  );
}
