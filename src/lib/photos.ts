import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { photoSrc, thumbPath } from "@/lib/photo-path";

/** 사진 경로 → 우리 앱 주소. 주소가 늘 같아서 휴대폰이 한 번 받은 사진을 다시 받지 않아요. */
export const photoUrl = photoSrc;

/** 저장소 경로 → 화면에서 쓸 주소 (예전 이름을 그대로 둬요) */
export async function signPhotos(_supabase: SupabaseClient, paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const p of paths) if (p) out[p] = photoUrl(p);
  return out;
}

/** 더 이상 안 쓰는 사진 파일을 저장소에서 지워요 (무료 1GB 아끼기). 실패해도 조용히 넘어가요. */
export async function removePhotos(supabase: SupabaseClient, paths: (string | null | undefined)[]) {
  // 관리자 키는 모든 사진을 지울 수 있으니, 나와 상대의 폴더(uid/...)에 있는 것만 골라요
  const { data: people } = await supabase.from("profiles").select("id");
  const folders = new Set((people ?? []).map((p) => p.id as string));
  const originals = paths.filter((p): p is string => !!p && folders.has(p.split("/")[0]) && !p.includes(".."));
  // 미리보기 파일도 같이 지워요 (없으면 그냥 넘어가요)
  const list = [...new Set([...originals, ...originals.map(thumbPath)])];
  if (list.length === 0) return;
  // 상대가 올린 사진(위시 추억)도 지울 수 있게, 가능하면 관리자 키로 지워요.
  const client = createAdminClient() ?? supabase;
  try {
    await client.storage.from("photos").remove(list);
  } catch {
    // 무시
  }
}
