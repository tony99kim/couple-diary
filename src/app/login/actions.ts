"use server";

import { redirect } from "next/navigation";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { connectCouple } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import { CONSENT_VERSION } from "@/lib/consent";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** verify: 메일로 보낸 확인 번호를 기다리는 이메일 */
export type LoginState = { error?: string; verify?: string };

const MIN_PASSWORD = 6;
const field = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const isBusy = (e: { code?: string; status?: number }) => e.status === 429 || e.code === "over_request_rate_limit" || e.code === "over_email_send_rate_limit";
const BUSY = "잠시 뒤에 다시 시도해 주세요.";
const TOO_SOON = "방금 보냈어요. 1분쯤 뒤에 다시 눌러 주세요.";
const WEAK = "비밀번호가 너무 쉬워요. 조금 더 길고 복잡하게 정해 주세요.";

/** 로그인·가입한 뒤: 초대 코드가 있으면 바로 연결하고, 안 되면 연결 화면에서 이유를 알려 줘요 */
async function enter(code: string): Promise<never> {
  if (!code) redirect("/");
  const r = await connectCouple(code);
  redirect(r === "ok" ? "/" : `/connect?${new URLSearchParams({ code: code.slice(0, 20), r })}`);
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const supabase = await createClient();
  const email = field(formData, "email").toLowerCase();
  const { error } = await supabase.auth.signInWithPassword({ email, password: String(formData.get("password") ?? "") });
  // 가입만 하고 메일 번호를 안 넣은 사람: 번호를 다시 보내고 이어서 넣게 해요
  if (error?.code === "email_not_confirmed") {
    await supabase.auth.resend({ type: "signup", email });
    return { verify: email };
  }
  if (error) return { error: "이메일이나 비밀번호를 다시 확인해 주세요." };
  // 원래 쓰던 사람은 연결 전에 한 번 더 볼 수 있게, 코드를 채운 연결 화면으로만 보내요
  const code = field(formData, "code");
  redirect(code ? `/connect?${new URLSearchParams({ code: code.slice(0, 20) })}` : "/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function signup(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = field(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nickname = field(formData, "nickname").slice(0, 20);
  const gender = String(formData.get("gender") ?? "");
  if (gender !== "f" && gender !== "m") return { error: "성별을 골라 주세요." };
  if (password.length < MIN_PASSWORD) return { error: "비밀번호는 6자 이상으로 정해 주세요." };
  if (!["age14", "service", "sensitive"].every((k) => formData.get(k) === "1")) return { error: "동의할 내용을 확인하고 체크해 주세요." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { nickname, gender, consent: CONSENT_VERSION } } });
  if (error) {
    // 어떤 이유로 막혔는지 맞게 알려 줘요
    const code = (error as { code?: string }).code ?? "";
    const msg = error.message ?? "";
    if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) return { error: "이미 가입된 이메일이에요. 로그인해 주세요." };
    if (code === "weak_password") return { error: WEAK };
    if (code === "email_address_invalid" || code === "validation_failed") return { error: "이메일 주소를 다시 확인해 주세요." };
    if (isBusy(error)) return { error: BUSY };
    if (code === "unexpected_failure" || code === "signup_disabled" || msg.includes("Database error") || msg.includes("signup closed")) return { error: "지금은 새로 가입을 받지 않아요." };
    return { error: "가입하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
  // 이메일 확인을 켜 두면, 이미 가입한 이메일이어도 오류 없이 빈 계정 정보가 와요 (메일은 가지 않아요)
  if (!data.session && data.user?.identities?.length === 0) return { error: "이미 가입된 이메일이에요. 로그인해 주세요." };
  // 이메일 확인을 켜 두면 메일로 온 번호를 넣어야 들어갈 수 있어요
  if (!data.session) return { verify: email };
  return enter(field(formData, "code"));
}

/** 가입 확인 번호 넣기 */
export async function verifySignup(prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = prev.verify ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: field(formData, "token"), type: "signup" });
  if (error) return { verify: email, error: isBusy(error) ? BUSY : "번호가 맞지 않거나 시간이 지났어요." };
  return enter(field(formData, "code"));
}

/** 메일 번호 다시 받기 */
export async function resendCode(email: string, type: "signup" | "recovery"): Promise<{ ok: boolean; text: string }> {
  const supabase = await createClient();
  const { error } = type === "signup" ? await supabase.auth.resend({ type: "signup", email: String(email) }) : await supabase.auth.resetPasswordForEmail(String(email));
  if (error) return { ok: false, text: isBusy(error) ? TOO_SOON : "보내지 못했어요. 잠시 뒤 다시 눌러 주세요." };
  return { ok: true, text: "다시 보냈어요. 가장 마지막에 온 번호를 넣어 주세요." };
}

/** 비밀번호 찾기 1: 메일로 번호 보내기. 가입된 이메일인지는 알려 주지 않아요. */
export async function requestReset(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = field(formData, "email").toLowerCase();
  if (!email) return { error: "이메일을 적어 주세요." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) return { error: isBusy(error) ? BUSY : "메일을 보내지 못했어요. 이메일 주소를 확인하고 다시 해 주세요." };
  return { verify: email };
}

/** 비밀번호 찾기 2: 번호를 확인하고 새 비밀번호로 바꿔요. 다른 기기는 로그아웃돼요. */
export async function resetPassword(prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = prev.verify ?? "";
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { verify: email, error: "비밀번호는 6자 이상으로 정해 주세요." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: field(formData, "token"), type: "recovery" });
  if (error) return { verify: email, error: isBusy(error) ? BUSY : "번호가 맞지 않거나 시간이 지났어요." };
  const { error: failed } = await supabase.auth.updateUser({ password });
  if (failed && (failed as { code?: string }).code !== "same_password") {
    // 번호는 한 번만 쓸 수 있어서 처음부터 다시 해야 해요
    await supabase.auth.signOut({ scope: "local" });
    const weak = (failed as { code?: string }).code === "weak_password";
    return { error: `${weak ? WEAK : "비밀번호를 바꾸지 못했어요."} 번호를 다시 받아 주세요.` };
  }
  await supabase.auth.signOut({ scope: "others" });
  redirect("/");
}

/** 탈퇴: 비밀번호를 다시 확인하고, 내 사진과 계정을 지워요. 내가 쓴 기록은 DB에서 같이 지워져요. */
export async function deleteAccount(password: string): Promise<{ error?: string }> {
  const user = await getCurrentUser();
  const admin = createAdminClient();
  if (!admin) return { error: "지금은 계정을 지울 수 없어요. 서버 설정이 필요해요." };
  // 지금 로그인은 건드리지 않고 비밀번호만 확인해요
  const check = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await check.auth.signInWithPassword({ email: user.email, password: String(password ?? "") });
  if (error || data.user?.id !== user.id) return { error: error && isBusy(error) ? BUSY : "비밀번호가 맞지 않아요." };

  // 사진이 남아 있으면 Supabase가 계정을 지워 주지 않아서 사진을 먼저 지워요
  const bucket = admin.storage.from("photos");
  for (const folder of [`${user.id}/thumb`, user.id]) {
    for (;;) {
      const { data: files, error: listError } = await bucket.list(folder, { limit: 1000 });
      if (listError) return { error: "사진을 지우지 못해서 멈췄어요. 잠시 뒤 다시 해 주세요." };
      const paths = files.filter((f) => f.id).map((f) => `${folder}/${f.name}`);
      if (paths.length === 0) break;
      const { data: removed, error: removeError } = await bucket.remove(paths);
      if (removeError || !removed?.length) return { error: "사진을 지우지 못해서 멈췄어요. 잠시 뒤 다시 해 주세요." };
    }
  }
  const { error: failed } = await admin.auth.admin.deleteUser(user.id);
  if (failed) return { error: "계정을 지우지 못했어요. 잠시 뒤 다시 해 주세요." };
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  return {};
}
