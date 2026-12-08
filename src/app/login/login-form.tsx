"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(
    login,
    {},
  );

  return (
    <form action={action} className="flex w-full flex-col gap-3">
      <input
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="이메일"
        className="rounded-xl border border-rose-200 bg-white px-4 py-3 outline-none focus:border-rose-400"
      />
      <input
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="비밀번호"
        className="rounded-xl border border-rose-200 bg-white px-4 py-3 outline-none focus:border-rose-400"
      />
      {state.error && <p className="text-sm text-rose-500">{state.error}</p>}
      <button
        disabled={pending}
        className="rounded-xl bg-rose-400 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "들어가는 중…" : "들어가기"}
      </button>
    </form>
  );
}
