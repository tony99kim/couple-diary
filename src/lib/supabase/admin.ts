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

/** 한 번에 1000줄까지만 오는 표를 끝까지 읽어요. 순서가 정해진 쿼리여야 빠지는 줄이 없어요. */
export async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const SIZE = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += SIZE) {
    const { data, error } = await page(from, from + SIZE - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < SIZE) return { data: rows, error: null };
  }
}
