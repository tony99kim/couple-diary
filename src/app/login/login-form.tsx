"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, type LoginState } from "./actions";

const field =
  "rounded-xl border border-rose-200 bg-white px-4 py-3 outline-none focus:border-rose-400";

export function LoginForm({ mode = "login" }: { mode?: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<LoginState, FormData>(
    isSignup ? signup : login,
    {},
  );

  return (
    <form action={action} className="flex w-full flex-col gap-3">
      {isSignup && (
        <input name="nickname" required placeholder="이름 (상대방에게 보여요)" className={field} />
      )}
      <input name="email" type="email" required autoComplete="email" placeholder="이메일" className={field} />
      <input
        name="password"
        type="password"
        required
        minLength={6}
        autoComplete={isSignup ? "new-password" : "current-password"}
        placeholder={isSignup ? "비밀번호 (6자 이상)" : "비밀번호"}
        className={field}
      />
      {state.error && <p className="text-sm text-rose-500">{state.error}</p>}
      <button disabled={pending} className="rounded-xl bg-rose-400 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "잠시만요…" : isSignup ? "가입하고 들어가기" : "들어가기"}
      </button>
      <p className="text-center text-sm text-stone-500">
        {isSignup ? (
          <>이미 가입했나요? <Link href="/login" className="text-rose-500">로그인</Link></>
        ) : (
          <>처음이에요? <Link href="/signup" className="text-rose-500">회원가입</Link></>
        )}
      </p>
    </form>
  );
}
