import { Suspense } from "react";
import { Nav, NavFallback } from "@/components/nav";
import { OfflineBanner } from "@/components/offline-banner";
import { BackBar } from "@/components/back-bar";
import { TopActions } from "@/components/top-actions";
import { TabSwipe } from "@/components/tab-swipe";
import { ScrollTop } from "@/components/scroll-top";
import { PageHelp } from "@/components/page-help";
import { LimitNotice } from "@/components/limit-notice";
import { LiveRefresh } from "@/components/live-refresh";
import { SavedHome } from "@/components/saved-home";
import { getDots } from "@/lib/data";

/** 도트 친구 사용법은 도트 친구가 있는 사람에게만 */
async function Help() {
  return <PageHelp dot={!!(await getDots()).mine} />;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* 설치한 앱에서는 100dvh가 보이는 화면보다 커서 맨 아래 "도움말"이 홈 버튼에 가려져요. 그만큼 짧게 잡아요. */}
      <main className="relative mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-md flex-col gap-5 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32 md:max-w-2xl md:px-8 md:pt-10">
        <Suspense fallback={null}>
          <BackBar />
        </Suspense>
        <Suspense fallback={null}>
          <TopActions />
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <Help />
        </Suspense>
      </main>
      <ScrollTop />
      <Suspense fallback={<NavFallback />}>
        <Nav />
      </Suspense>
      <Suspense fallback={null}>
        <TabSwipe />
      </Suspense>
      <OfflineBanner />
      <LimitNotice />
      <LiveRefresh />
      <SavedHome />
    </>
  );
}
