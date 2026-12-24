import { Suspense } from "react";
import { Nav, NavFallback } from "@/components/nav";
import { OfflineBanner } from "@/components/offline-banner";
import { BackBar } from "@/components/back-bar";
import { NoticeBell } from "@/components/notice-bell";
import { ScrollTop } from "@/components/scroll-top";
import { PageHelp } from "@/components/page-help";
import { LiveRefresh } from "@/components/live-refresh";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32 md:max-w-2xl md:px-8 md:pt-10">
        <Suspense fallback={null}>
          <BackBar />
        </Suspense>
        <Suspense fallback={null}>
          <NoticeBell />
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <PageHelp />
        </Suspense>
      </main>
      <ScrollTop />
      <Suspense fallback={<NavFallback />}>
        <Nav />
      </Suspense>
      <OfflineBanner />
      <LiveRefresh />
    </>
  );
}
