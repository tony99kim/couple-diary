"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveAppConfig, sendTestMail } from "@/app/actions";
import { SafeForm } from "@/components/safe-form";
import { SubmitButton } from "@/components/submit-button";
import { Button, Card, inputClass } from "@/components/ui";

export type OperatorInfo = {
  users: number;
  couples: number;
  signup_limit: number | null;
  email_ready: boolean;
  contact_name: string | null;
  contact_email: string | null;
  mail_company: string | null;
};
const FAILED = "저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.";

/** 가입 인원 */
export function OperatorSignup({ info }: { info: OperatorInfo }) {
  const { users, couples, signup_limit: limit } = info;
  const left = limit === null ? null : Math.max(0, limit - users);
  const todo = [!info.email_ready && "메일 연결", !(info.contact_name && info.contact_email) && "처리방침 연락처"].filter(Boolean);
  return (
    <Card>
      <h2 className="text-[15px] font-bold text-stone-800">가입 인원</h2>
      <p className="mt-0.5 text-sm leading-6 text-stone-600">
        지금 {users}명, 연결된 커플 {couples}쌍 · {left === null ? "누구나 가입할 수 있어요" : left ? `${left}명 더 가입할 수 있어요` : "더 가입할 수 없어요"}
      </p>
      {todo.length > 0 && (
        <p className="mt-2 break-keep rounded-2xl bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-600">
          모르는 사람에게 열기 전에 {todo.join(", ")}부터 해 주세요.{!info.email_ready && " 메일이 없으면 남의 이메일로도 가입할 수 있고, 비밀번호를 찾을 수 없어요."}
        </p>
      )}
      <SafeForm key={String(limit)} action={saveAppConfig} errorText="0에서 100000 사이 숫자로 적어 주세요. 맞게 적었다면 잠시 뒤 다시 눌러 주세요." className="mt-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <input name="limit" type="number" inputMode="numeric" min={0} max={100000} required aria-label="가입할 수 있는 전체 인원" placeholder="전체 인원" defaultValue={limit ?? ""} className={inputClass} />
          <SubmitButton pendingText="저장 중…">명까지 받기</SubmitButton>
        </div>
      </SafeForm>
      {limit !== null && (
        <SafeForm action={saveAppConfig} errorText={FAILED} className="mt-2">
          <input type="hidden" name="limit" value="none" />
          <SubmitButton variant="soft" className="w-full" pendingText="여는 중…">
            인원 제한 없이 열기
          </SubmitButton>
        </SafeForm>
      )}
    </Card>
  );
}

/** 메일 */
export function OperatorMail({ info }: { info: OperatorInfo }) {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <Card>
      <h2 className="text-[15px] font-bold text-stone-800">메일</h2>
      <p className="mt-0.5 break-keep text-sm leading-6 text-stone-600">
        {info.email_ready ? "켜져 있어요. 로그인 화면에 ‘비밀번호를 잊었어요’가 나와요." : "꺼져 있어요. Supabase에 메일을 연결하고, 시험 메일이 오면 켜 주세요."}
      </p>
      <Button
        type="button"
        variant="soft"
        className="mt-3 w-full"
        disabled={pending}
        onClick={() => start(async () => setMsg(await sendTestMail().catch(() => "보내지 못했어요. 잠시 뒤 다시 눌러 주세요.")))}
      >
        {pending ? "보내는 중…" : "내 이메일로 시험 메일 보내기"}
      </Button>
      {msg && <p role="status" className="mt-2 break-keep px-1 text-xs leading-5 text-stone-600">{msg}</p>}
      <SafeForm action={saveAppConfig} errorText={FAILED} className="mt-2">
        <input type="hidden" name="email_ready" value={info.email_ready ? "0" : "1"} />
        <SubmitButton variant={info.email_ready ? "ghost" : "primary"} className="w-full" pendingText="바꾸는 중…">
          {info.email_ready ? "비밀번호 찾기 끄기" : "메일이 왔어요, 비밀번호 찾기 켜기"}
        </SubmitButton>
      </SafeForm>
    </Card>
  );
}

/** 처리방침에 나오는 연락처 */
export function OperatorContact({ info }: { info: OperatorInfo }) {
  return (
    <Card>
      <h2 className="text-[15px] font-bold text-stone-800">처리방침에 적을 연락처</h2>
      <p className="mb-3 mt-0.5 break-keep text-xs leading-5 text-stone-500">
        여기 적은 것은 <Link href="/privacy" className="underline underline-offset-2">개인정보 처리방침</Link>에서 누구나 볼 수 있어요.
      </p>
      <SafeForm action={saveAppConfig} errorText={FAILED} className="flex flex-col gap-2">
        <input name="contact_name" maxLength={50} aria-label="책임자 이름" placeholder="개인정보 보호책임자 이름" defaultValue={info.contact_name ?? ""} className={inputClass} />
        <input name="contact_email" type="email" maxLength={200} aria-label="연락받을 이메일" placeholder="연락받을 이메일" defaultValue={info.contact_email ?? ""} className={inputClass} />
        <input name="mail_company" maxLength={50} aria-label="메일을 보내 주는 회사" placeholder="메일을 보내 주는 회사 (예: Google)" defaultValue={info.mail_company ?? ""} className={inputClass} />
        <SubmitButton pendingText="저장 중…">저장</SubmitButton>
      </SafeForm>
    </Card>
  );
}
