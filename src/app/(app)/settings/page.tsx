import { Suspense } from "react";
import { Bell, LogOut, Palette, UserRound } from "lucide-react";
import { ThemePicker } from "@/components/theme-picker";
import { getPeople, displayName } from "@/lib/data";
import { saveNickname } from "@/app/actions";
import { logout } from "@/app/login/actions";
import { PushToggle } from "@/components/push-toggle";
import { InviteCard } from "@/components/invite-card";
import { Button, Card, Loading, PageHeader, SectionTitle, inputClass } from "@/components/ui";

export default function Settings() {
  return (
    <>
      <PageHeader title="설정" />
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { me, partner, user } = await getPeople();
  return (
    <>
      {!partner && <InviteCard />}
      <Card>
        <SectionTitle icon={<UserRound className="size-4" />}>내 이름</SectionTitle>
        <form action={saveNickname} className="flex items-center gap-2">
          <input name="nickname" defaultValue={me.nickname ?? ""} required className={inputClass} />
          <Button>저장</Button>
        </form>
        <p className="mt-2 px-1 text-xs text-stone-400">{partner ? `${displayName(partner)}의 화면에 이 이름으로 보여요.` : "상대방 화면에 이 이름으로 보여요."}</p>
      </Card>
      <Card>
        <SectionTitle icon={<Palette className="size-4" />}>화면 모드</SectionTitle>
        <ThemePicker />
      </Card>
      <Card>
        <SectionTitle icon={<Bell className="size-4" />}>알림</SectionTitle>
        <PushToggle />
      </Card>
      <Card className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-stone-500">{user.email}</p>
        <form action={logout}>
          <Button variant="ghost" size="sm">
            <LogOut className="size-4" /> 로그아웃
          </Button>
        </form>
      </Card>
    </>
  );
}
