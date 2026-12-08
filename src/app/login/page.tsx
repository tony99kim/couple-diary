import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-8 px-6">
      <div className="text-center">
        <img src="/icons/icon-192.png" alt="" className="mx-auto size-20 rounded-[22px] shadow-soft" />
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">우리 교환일기</h1>
        <p className="mt-1 text-sm text-stone-500">둘만의 작은 공간</p>
      </div>
      <LoginForm />
    </main>
  );
}
