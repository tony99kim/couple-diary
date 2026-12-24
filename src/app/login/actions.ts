"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "이메일이나 비밀번호를 다시 확인해 주세요." };
  }
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function signup(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nickname = String(formData.get("nickname") ?? "").trim();

  const gender = String(formData.get("gender") ?? "");
  if (gender !== "f" && gender !== "m") {
    return { error: "성별을 골라 주세요." };
  }
  if (password.length < 6) {
    return { error: "비밀번호는 6자 이상으로 정해 주세요." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nickname, gender } },
  });
  if (error) {
    // 어떤 이유로 막혔는지 맞게 알려 줘요 (예전엔 모든 오류가 "이미 두 사람" 문구로 나왔어요)
    const code = (error as { code?: string }).code ?? "";
    const msg = error.message ?? "";
    if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) {
      return { error: "이미 가입된 이메일이에요. 로그인해 주세요." };
    }
    if (code === "weak_password") {
      return { error: "비밀번호가 너무 쉬워요. 조금 더 길고 복잡하게 정해 주세요." };
    }
    if (code === "email_address_invalid" || code === "validation_failed") {
      return { error: "이메일 주소를 다시 확인해 주세요." };
    }
    if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || error.status === 429) {
      return { error: "잠시 뒤에 다시 시도해 주세요." };
    }
    if (code === "unexpected_failure" || code === "signup_disabled" || msg.includes("Database error") || msg.includes("signup closed")) {
      return { error: "이미 두 사람이 가입했어요. 우리 둘만 쓰는 곳이에요 🙂" };
    }
    return { error: "가입하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
  if (!data.session) {
    return { error: "가입은 됐는데 이메일 확인이 필요해요. 메일함을 확인해 주세요." };
  }
  redirect("/");
}
