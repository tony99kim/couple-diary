import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** 저장소 경로 → 1시간짜리 서명 URL */
export async function signPhotos(supabase: SupabaseClient, paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return {};
  const { data } = await supabase.storage.from("photos").createSignedUrls(unique, 60 * 60);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}
