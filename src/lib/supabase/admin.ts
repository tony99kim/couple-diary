import "server-only";
import { createClient } from "@supabase/supabase-js";

// 알림 발송처럼 로그인 세션이 없는 서버 작업용. SUPABASE_SECRET_KEY가 없으면 null.
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
