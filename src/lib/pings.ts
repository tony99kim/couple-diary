import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { REACTS } from "@/lib/mood";
import { todayKST } from "@/lib/time";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** 오늘(한국 시간) from이 보낸 콕·반응 횟수. 줄을 가져오지 않고 DB가 세어서 몇 번이든 정확해요. */
export async function countPings(supabase: Supabase, from: string, kind: "react" | "poke", value?: string) {
  let query = supabase
    .from("mood_pings")
    .select("id", { count: "exact", head: true })
    .eq("kind", kind)
    .eq("from_id", from)
    .gte("created_at", new Date(`${todayKST()}T00:00:00+09:00`).toISOString());
  if (value) query = query.eq("value", value);
  const { count } = await query;
  return count ?? 0;
}

/** 오늘 보낸 반응의 종류별 횟수 */
export async function countReacts(supabase: Supabase, from: string): Promise<Record<string, number>> {
  const counts = await Promise.all(REACTS.map((r) => countPings(supabase, from, "react", r.key)));
  return Object.fromEntries(REACTS.map((r, i) => [r.key, counts[i]]));
}
