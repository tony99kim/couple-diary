"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, useTransition, type FormEvent } from "react";
import { ConsentCheck } from "@/components/consent-check";
import { SENSITIVE_CONSENT, SERVICE_CONSENT } from "@/lib/consent";
import { login, requestReset, resendCode, resetPassword, signup, verifySignup, type LoginState } from "./actions";

const field =
  "w-full rounded-2xl border-0 bg-white px-4 py-3.5 text-[15px] outline-none ring-1 ring-brand-100 placeholder:text-stone-400 focus:ring-2 focus:ring-brand-300";

/** 폼 action으로 보내면 오류가 났을 때 적은 것과 체크한 것이 모두 비워져서, 직접 보내요 */
const send = (action: (fd: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  startTransition(() => action(fd));
};

function Submit({ pending, children }: { pending: boolean; children: string }) {
  return (
    <button disabled={pending} className="mt-1 rounded-full bg-brand-500 py-4 font-semibold text-onbrand shadow-[0_6px_16px_-6px_rgb(236_90_126/0.6)] transition active:scale-[0.98] disabled:opacity-60">
      {pending ? "잠시만요…" : children}
    </button>
  );
}

const ErrorText = ({ text }: { text?: string }) => (text ? <p role="alert" className="break-keep text-sm text-danger-600">{text}</p> : null);

const TokenField = () => (
  <input name="token" required inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="메일로 온 번호" className={field} />
);

/** 메일이 안 왔을 때 */
function Resend({ email, type }: { email: string; type: "signup" | "recovery" }) {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="text-center text-xs leading-5 text-stone-500">
      <p className="break-keep">메일이 안 보이면 스팸함도 확인해 주세요.</p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await resendCode(email, type).catch(() => ({ text: "보내지 못했어요. 잠시 뒤 다시 눌러 주세요." }));
            setMsg(r.text);
          })
        }
        className="px-3 py-2 text-sm font-semibold text-brand-600 disabled:opacity-60"
      >
        {pending ? "보내는 중…" : "번호 다시 받기"}
      </button>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}

/** code: 초대 링크로 들어왔을 때의 코드 */
export function LoginForm({ mode = "login", code = "" }: { mode?: "login" | "signup"; code?: string }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<LoginState, FormData>(
    async (prev, fd) => (prev.verify ? verifySignup(prev, fd) : isSignup ? signup(prev, fd) : login(prev, fd)),
    {},
  );
  const keep = code ? `?code=${encodeURIComponent(code)}` : "";

  if (state.verify) {
    return (
      <form key="verify" onSubmit={send(action)} className="flex w-full flex-col gap-3">
        <p className="break-keep text-center text-sm leading-6 text-stone-600">{state.verify}로 확인 번호를 보냈어요. 메일에 적힌 번호를 넣어 주세요.</p>
        <TokenField />
        <input type="hidden" name="code" value={code} />
        <ErrorText text={state.error} />
        <Submit pending={pending}>확인하고 들어가기</Submit>
        <Resend email={state.verify} type="signup" />
      </form>
    );
  }

  return (
    <form key="main" onSubmit={send(action)} className="flex w-full flex-col gap-3">
      {isSignup && (
        <input name="nickname" required maxLength={20} placeholder="이름 (상대방에게 보여요)" className={field} />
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
      {isSignup ? (
        <input name="code" defaultValue={code} maxLength={20} autoComplete="off" autoCapitalize="characters" placeholder="초대 코드 (없으면 비워 두세요)" className={field} />
      ) : (
        <input type="hidden" name="code" value={code} />
      )}
      {isSignup && (
        <div className="flex flex-col gap-2 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-brand-100">
          <ConsentCheck name="age14" label="(필수) 만 14세 이상이에요" />
          <ConsentCheck name="service" text={SERVICE_CONSENT} label="(필수) 개인정보 수집과 이용에 동의해요" />
          <ConsentCheck name="sensitive" text={SENSITIVE_CONSENT} label="(필수) 기도와 마음 기록 저장에 동의해요" />
        </div>
      )}
      <ErrorText text={state.error} />
      <Submit pending={pending}>{isSignup ? "가입하고 들어가기" : "들어가기"}</Submit>
      <p className="text-center text-sm text-stone-500">
        {isSignup ? (
          <>이미 가입했나요? <Link href={`/login${keep}`} className="text-brand-600">로그인</Link></>
        ) : (
          <>처음이에요? <Link href={`/signup${keep}`} className="text-brand-600">회원가입</Link></>
        )}
      </p>
    </form>
  );
}

/** 비밀번호 찾기: 이메일 → 메일로 온 번호와 새 비밀번호 */
export function ForgotForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(async (prev, fd) => (prev.verify ? resetPassword(prev, fd) : requestReset(prev, fd)), {});
  return (
    <form onSubmit={send(action)} className="flex w-full flex-col gap-3">
      {state.verify ? (
        <>
          <p className="break-keep text-center text-sm leading-6 text-stone-600">{state.verify}로 가입했다면 번호가 도착해요. 번호와 새 비밀번호를 넣어 주세요.</p>
          <TokenField />
          <input key="new" name="password" type="password" required minLength={6} autoComplete="new-password" placeholder="새 비밀번호 (6자 이상)" className={field} />
        </>
      ) : (
        <input key="email" name="email" type="email" required autoComplete="email" placeholder="가입한 이메일" className={field} />
      )}
      <ErrorText text={state.error} />
      <Submit pending={pending}>{state.verify ? "비밀번호 바꾸고 들어가기" : "번호 받기"}</Submit>
      {state.verify && <Resend email={state.verify} type="recovery" />}
      <Link href="/login" className="text-center text-sm text-brand-600">로그인으로 돌아가기</Link>
    </form>
  );
}
