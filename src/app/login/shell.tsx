import type { ReactNode } from "react";

/** 로그인·가입·비밀번호 찾기 화면의 틀 */
export function LoginShell({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-8 px-6">
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="mx-auto size-20 rounded-[22px] shadow-soft" />
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">오늘의 우리</h1>
        <p className="mt-1 text-sm text-stone-500">{subtitle}</p>
      </div>
      {children}
    </main>
  );
}

/** 메일 보내기(SMTP)를 설정했을 때만 비밀번호 찾기를 보여 줘요 */
export const canReset = process.env.EMAIL_READY === "1";
