import Link from "next/link";
import { Suspense } from "react";
import { Bell, BookOpen, CalendarHeart, ChevronRight, ClipboardList, Flower2, HeartHandshake, MessageCircleHeart, Palette, UserRound } from "lucide-react";
import { ThemePicker } from "@/components/theme-picker";
import { getPeople, displayName, getGenders } from "@/lib/data";
import { saveNickname } from "@/app/actions";
import { TogetherForm } from "@/components/together-form";
import { josa } from "@/lib/josa";
import { todayKST } from "@/lib/time";
import { LogoutButton } from "@/components/logout-button";
import { PushKinds } from "@/components/push-kinds";
import { PushToggle } from "@/components/push-toggle";
import { GenderPicker } from "@/components/gender-picker";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { Card, Loading, PageHeader, SectionTitle, inputClass } from "@/components/ui";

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
  const [{ data: together }, { data: off }, genders, { data: operator }] = await Promise.all([
    supabase.from("profiles").select("together_since").not("together_since", "is", null).limit(1),
    supabase.from("push_off").select("kind").eq("user_id", user.id),
    getGenders(),
    supabase.rpc("is_operator"),
  ]);
  const viewer = genders.mine === "m";
  const since = (together?.[0]?.together_since as string | undefined) ?? "";
  return (
    <>
      <Card>
        <SectionTitle icon={<UserRound className="size-4" />}>내 정보</SectionTitle>
        <SafeForm action={saveNickname} className="flex flex-col gap-1.5" errorText="저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.">
          <div className="flex items-center gap-2">
            <input name="nickname" aria-label="내 이름" defaultValue={me.nickname ?? ""} required className={inputClass} />
            <SubmitButton pendingText="저장 중…">저장</SubmitButton>
          </div>
        </SafeForm>
        <p className="mt-2 px-1 text-xs text-stone-400">{partner ? `${displayName(partner)}의 화면에 이 이름으로 보여요.` : "상대방 화면에 이 이름으로 보여요."}</p>
        {genders.mine !== undefined && (
          <div className="mt-4 border-t border-brand-100 pt-4">
            <p className="mb-2 px-1 text-sm font-semibold text-stone-600">성별</p>
            <GenderPicker value={genders.mine} />
            <p className="mt-2 break-keep px-1 text-xs leading-5 text-stone-500">월경 달력에서 여자는 기록하는 화면, 남자는 상대의 달력을 보는 화면이 나와요.</p>
          </div>
        )}
      </Card>
      <Link href="/connect" className="block">
        <Card className="flex items-center gap-3">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-500">
            <HeartHandshake className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-stone-800">커플 연결</p>
            <p className="text-xs text-stone-400">{partner ? `${josa(displayName(partner), "과/와")} 연결돼 있어요` : "초대 코드로 상대와 이어져요"}</p>
          </div>
          <ChevronRight className="size-5 text-stone-300" />
        </Card>
      </Link>
      <Card>
        <div id="together" className="scroll-mt-6" />
        <SectionTitle icon={<CalendarHeart className="size-4" />}>사귄 날</SectionTitle>
        <TogetherForm since={since} today={todayKST()} />
      </Card>
      <Card>
        <SectionTitle icon={<Palette className="size-4" />}>화면 모드</SectionTitle>
        <ThemePicker />
      </Card>
      <Card id="push" className="scroll-mt-6">
        <SectionTitle icon={<Bell className="size-4" />}>알림</SectionTitle>
        <PushToggle />
        {/* 못 불러오면 전부 켜진 것처럼 보이지 않게 감춰요 */}
        {off && <PushKinds off={off.map((o) => o.kind)} />}
      </Card>
      <Link href="/cycle" className="block">
        <Card className="flex items-center gap-3">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-500">
            <Flower2 className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-stone-800">{viewer ? `${displayName(partner)} 달력` : "월경 달력"}</p>
            <p className="text-xs text-stone-400">{viewer ? "다음 월경 예정일과 챙길 것을 봐요" : "다음 월경 예정일과 배란 예상일을 계산해요"}</p>
          </div>
          <ChevronRight className="size-5 text-stone-300" />
        </Card>
      </Link>
      <Link href="/guide" className="block">
        <Card className="flex items-center gap-3">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-500">
            <BookOpen className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-stone-800">앱 사용설명서</p>
            <p className="text-xs text-stone-400">화면마다 할 수 있는 것을 모아 뒀어요</p>
          </div>
          <ChevronRight className="size-5 text-stone-300" />
        </Card>
      </Link>
      <Link href="/feedback" className="block">
        <Card className="flex items-center gap-3">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-500">
            <MessageCircleHeart className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-stone-800">의견 보내기</p>
            <p className="text-xs text-stone-400">바라는 점, 불편한 점, 후기를 남겨 주세요</p>
          </div>
          <ChevronRight className="size-5 text-stone-300" />
        </Card>
      </Link>
      {operator === true && (
        <Link href="/operator" className="block">
          <Card className="flex items-center gap-3">
            <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand-500">
              <ClipboardList className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold text-stone-800">운영자 화면</p>
              <p className="text-xs text-stone-500">받은 의견, 가입 인원, 메일을 관리해요. 나에게만 보여요</p>
            </div>
            <ChevronRight className="size-5 text-stone-300" />
          </Card>
        </Link>
      )}
      <Card className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-stone-500">{user.email}</p>
        <LogoutButton />
      </Card>
      <div className="flex justify-center gap-2 text-xs text-stone-500 underline underline-offset-4">
        <Link href="/privacy" className="px-3 py-2">개인정보 처리방침</Link>
        <Link href="/account" className="px-3 py-2">계정 지우기</Link>
      </div>
    </>
  );
}
