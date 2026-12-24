import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

/** 운영자가 정한 앱 설정 중 로그인 전에도 보이는 것 (DB의 public_info) */
export type AppInfo = { open: boolean; email_ready: boolean; contact_name: string | null; contact_email: string | null; mail_company: string | null };

const UNKNOWN: AppInfo = { open: true, email_ready: false, contact_name: null, contact_email: null, mail_company: null };

export const getAppInfo = cache(async (): Promise<AppInfo> => {
  await connection();
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc("public_info");
  // 못 읽으면 가입을 막지 않아요. 진짜 제한은 DB가 해요
  return error || !data ? UNKNOWN : (data as AppInfo);
});
