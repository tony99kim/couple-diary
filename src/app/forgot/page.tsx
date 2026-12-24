import Link from "next/link";
import { Suspense } from "react";
import { getAppInfo } from "@/lib/app-info";
import { ForgotForm } from "../login/login-form";
import { LoginShell } from "../login/shell";

export default function ForgotPage() {
  return (
    <LoginShell subtitle="비밀번호를 새로 정해요">
      <Suspense fallback={null}>
        <Form />
      </Suspense>
    </LoginShell>
  );
}

async function Form() {
  if ((await getAppInfo()).email_ready) return <ForgotForm />;
  return (
    <div className="flex flex-col gap-3 text-center text-sm text-stone-600">
      <p className="break-keep leading-6">아직 메일을 보낼 수 없어서 여기서는 바꿀 수 없어요.</p>
      <Link href="/login" className="text-brand-600">로그인으로 돌아가기</Link>
    </div>
  );
}
