import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { ForgotLink, LoginShell } from "./shell";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <LoginShell subtitle="둘만의 작은 공간">
      <Suspense fallback={<LoginForm />}>
        <Form searchParams={searchParams} />
      </Suspense>
      <ForgotLink />
    </LoginShell>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { code } = await searchParams;
  return <LoginForm code={typeof code === "string" ? code.slice(0, 20) : ""} />;
}
