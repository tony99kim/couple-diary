import { notFound } from "next/navigation";
import { ForgotForm } from "../login/login-form";
import { LoginShell, canReset } from "../login/shell";

export default function ForgotPage() {
  if (!canReset) notFound();
  return (
    <LoginShell subtitle="비밀번호를 새로 정해요">
      <ForgotForm />
    </LoginShell>
  );
}
