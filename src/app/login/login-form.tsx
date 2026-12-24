"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, type LoginState } from "./actions";

const field =
  "w-full rounded-2xl border-0 bg-white px-4 py-3.5 text-[15px] outline-none ring-1 ring-brand-100 placeholder:text-stone-400 focus:ring-2 focus:ring-brand-300";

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
      {isSignup && (
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="sr-only">성별</legend>
          {[
            ["f", "여자"],
            ["m", "남자"],
          ].map(([v, label]) => (
            <label key={v} className="cursor-pointer">
              <input type="radio" name="gender" value={v} required className="peer sr-only" />
              <span className="block rounded-2xl bg-white py-3.5 text-center text-[15px] font-semibold text-stone-500 ring-1 ring-brand-100 transition peer-checked:bg-brand-50 peer-checked:text-brand-600 peer-checked:ring-2 peer-checked:ring-brand-400 peer-focus-visible:ring-2">{label}</span>
            </label>
          ))}
        </fieldset>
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
      {state.error && <p className="text-sm text-brand-600">{state.error}</p>}
      <button disabled={pending} className="mt-1 rounded-full bg-brand-500 py-4 font-semibold text-onbrand shadow-[0_6px_16px_-6px_rgb(236_90_126/0.6)] transition active:scale-[0.98] disabled:opacity-60">
        {pending ? "잠시만요…" : isSignup ? "가입하고 들어가기" : "들어가기"}
      </button>
      <p className="text-center text-sm text-stone-500">
        {isSignup ? (
          <>이미 가입했나요? <Link href="/login" className="text-brand-600">로그인</Link></>
        ) : (
          <>처음이에요? <Link href="/signup" className="text-brand-600">회원가입</Link></>
        )}
      </p>
    </form>
  );
}
