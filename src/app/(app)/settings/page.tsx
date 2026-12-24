import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Bell, BookOpen, CalendarHeart, ChevronRight, ClipboardList, Flower2, HeartHandshake, MessageCircleHeart, Palette, UserRound } from "lucide-react";
import { ThemePicker } from "@/components/theme-picker";
import { getPeople, displayName, getBirthdays, getGenders } from "@/lib/data";
import { saveNickname } from "@/app/actions";
import { TogetherForm } from "@/components/together-form";
import { josa } from "@/lib/josa";
import { todayKST } from "@/lib/time";
import { LogoutButton } from "@/components/logout-button";
import { PushKinds } from "@/components/push-kinds";
import { PushToggle } from "@/components/push-toggle";
import { BirthdayForm } from "@/components/birthday-form";
import { GenderPicker } from "@/components/gender-picker";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { Card, Loading, PageHeader, Section, SectionTitle, inputClass } from "@/components/ui";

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
  const { me, partner, user, supabase } = await getPeople();
  const [{ data: together }, { data: off }, genders, birthdays, { data: operator }] = await Promise.all([
    supabase.from("profiles").select("together_since").not("together_since", "is", null).limit(1),
    supabase.from("push_off").select("kind").eq("user_id", user.id),
    getGenders(),
    getBirthdays(),
    supabase.rpc("is_operator"),
  ]);
  const viewer = genders.mine === "m";
  const since = (together?.[0]?.together_since as string | undefined) ?? "";
  return (
    <div className="flex flex-col gap-8">
      <Section title="나와 우리">
        <Card>
          <SectionTitle icon={<UserRound className="size-4" />}>내 정보</SectionTitle>
          <SafeForm action={saveNickname} className="flex flex-col gap-1.5" errorText="저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.">
            <div className="flex items-center gap-2">
              <input name="nickname" aria-label="내 이름" defaultValue={me.nickname ?? ""} required className={inputClass} />
              <SubmitButton pendingText="저장 중…">저장</SubmitButton>
            </div>
          </SafeForm>
          <p className="mt-2 px-1 text-xs text-stone-400">{partner ? `${displayName(partner)}의 화면에 이 이름으로 보여요.` : "상대방 화면에 이 이름으로 보여요."}</p>
          {birthdays.mine !== undefined && (
            <div id="birthday" className="mt-4 scroll-mt-6 border-t border-brand-100 pt-4">
              <p className="mb-2 px-1 text-sm font-semibold text-stone-600">생일</p>
              <BirthdayForm value={birthdays.mine} partnerName={displayName(partner)} thisYear={Number(todayKST().slice(0, 4))} />
            </div>
          )}
          {genders.mine !== undefined && (
            <div className="mt-4 border-t border-brand-100 pt-4">
              <p className="mb-2 px-1 text-sm font-semibold text-stone-600">성별</p>
              <GenderPicker value={genders.mine} />
              <p className="mt-2 break-keep px-1 text-xs leading-5 text-stone-500">챙김 달력에서 여자는 기록하는 화면, 남자는 상대의 날짜를 보는 화면이 나와요.</p>
            </div>
          )}
        </Card>
        <Rows>
          <LinkRow href="/connect" icon={<HeartHandshake className="size-4" />} title="커플 연결" desc={partner ? `${josa(displayName(partner), "과/와")} 연결돼 있어요` : "초대 코드로 상대와 이어져요"} />
          <LinkRow href="/cycle" icon={<Flower2 className="size-4" />} title={viewer ? `${displayName(partner)} 챙김 달력` : "챙김 달력"} desc={viewer ? "다음 월경 예정일과 챙길 것을 봐요" : "다음 월경 예정일과 배란 예상일을 계산해요"} />
        </Rows>
        <Card>
          <div id="together" className="scroll-mt-6" />
          <SectionTitle icon={<CalendarHeart className="size-4" />}>사귄 날</SectionTitle>
          <TogetherForm since={since} today={todayKST()} />
        </Card>
      </Section>
      <Section title="알림과 화면">
        <Card id="push" className="scroll-mt-6">
          <SectionTitle icon={<Bell className="size-4" />}>알림</SectionTitle>
          <PushToggle />
          {/* 못 불러오면 전부 켜진 것처럼 보이지 않게 감춰요 */}
          {off && <PushKinds off={off.map((o) => o.kind)} />}
        </Card>
        <Card>
          <SectionTitle icon={<Palette className="size-4" />}>화면 모드</SectionTitle>
          <ThemePicker />
        </Card>
      </Section>
      <Section title="도움말과 의견">
        <Rows>
          <LinkRow href="/guide?from=settings" icon={<BookOpen className="size-4" />} title="앱 사용설명서" desc="화면마다 할 수 있는 것을 모아 뒀어요" />
          <LinkRow href="/feedback" icon={<MessageCircleHeart className="size-4" />} title="의견 보내기" desc="바라는 점, 불편한 점, 후기를 남겨 주세요" />
          {operator === true && (
            <LinkRow href="/operator" icon={<ClipboardList className="size-4" />} title="운영자 화면" desc="받은 의견, 가입 인원, 메일을 관리해요. 나에게만 보여요" />
          )}
        </Rows>
      </Section>
      <Section title="계정">
        <Card className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm text-stone-500">{user.email}</p>
          <LogoutButton />
        </Card>
        <div className="flex justify-center gap-2 text-xs text-stone-500 underline underline-offset-4">
          <Link href="/privacy" className="px-3 py-2">개인정보 처리방침</Link>
          <Link href="/account" className="px-3 py-2 text-danger-600">계정 삭제</Link>
        </div>
      </Section>
    </div>
  );
}

/** 다른 화면으로 가는 줄을 한 카드에 모아요 */
function Rows({ children }: { children: ReactNode }) {
  return <Card className="flex flex-col divide-y divide-brand-100/60 !py-1.5">{children}</Card>;
}

function LinkRow({ href, icon, title, desc }: { href: string; icon: ReactNode; title: string; desc: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 py-3.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-stone-800">{title}</span>
        <span className="block break-keep text-xs leading-5 text-stone-500">{desc}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-stone-300" />
    </Link>
  );
}
