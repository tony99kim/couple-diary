import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getAppInfo } from "@/lib/app-info";

/** 로그인·가입·비밀번호 찾기 화면의 틀 */
export function LoginShell({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-8 px-6 py-10">
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="mx-auto size-20 rounded-[22px] shadow-soft" />
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">오늘의 우리</h1>
        <p className="mt-1 text-sm text-stone-500">{subtitle}</p>
      </div>
      {children}
      <Link href="/privacy" className="text-xs text-stone-500 underline underline-offset-4">개인정보 처리방침</Link>
    </main>
  );
}

/** 메일을 보낼 수 있을 때만 비밀번호 찾기를 보여 줘요. 폼이 이걸 기다리지 않게 따로 불러와요. */
export function ForgotLink() {
  return (
    <Suspense fallback={null}>
      <Forgot />
    </Suspense>
  );
}
async function Forgot() {
  if (!(await getAppInfo()).email_ready) return null;
  return <Link href="/forgot" className="-mt-4 text-center text-sm text-stone-500 underline underline-offset-4">비밀번호를 잊었어요</Link>;
}

/** 가입을 받지 않을 때는 다 적기 전에 먼저 알려 줘요 */
export function ClosedNotice() {
  return (
    <Suspense fallback={null}>
      <Closed />
    </Suspense>
  );
}
async function Closed() {
  if ((await getAppInfo()).open) return null;
  return <p className="w-full break-keep rounded-2xl bg-brand-50 px-4 py-3 text-center text-sm font-semibold text-brand-600">지금은 새로 가입을 받지 않아요.</p>;
}
