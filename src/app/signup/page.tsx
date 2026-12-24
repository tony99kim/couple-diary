import { Suspense } from "react";
import { LoginForm } from "../login/login-form";
import { ClosedNotice, LoginShell } from "../login/shell";

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <LoginShell subtitle="한 번만 가입하면 계속 로그인돼 있어요">
      <ClosedNotice />
      <Suspense fallback={<LoginForm mode="signup" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </LoginShell>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const { code } = await searchParams;
  return <LoginForm mode="signup" code={typeof code === "string" ? code.slice(0, 20) : ""} />;
}
