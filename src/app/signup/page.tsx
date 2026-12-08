import { LoginForm } from "../login/login-form";

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-8 px-6">
      <div className="text-center">
        <p className="text-5xl">💌</p>
        <h1 className="mt-3 text-2xl font-bold">우리 교환일기</h1>
        <p className="mt-1 text-sm text-stone-500">한 번만 가입하면 계속 로그인돼 있어요</p>
      </div>
      <LoginForm mode="signup" />
    </main>
  );
}
