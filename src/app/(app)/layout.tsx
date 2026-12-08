import { Suspense } from "react";
import { Nav, NavBar } from "@/components/nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32">
        {children}
      </main>
      <Suspense fallback={<NavBar pathname="" />}>
        <Nav />
      </Suspense>
    </>
  );
}
