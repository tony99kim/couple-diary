import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { REACTS } from "@/lib/mood";
import { todayKST } from "@/lib/time";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type PingCount = { from_id: string; kind: string; value: string | null; n: number };

/** 오늘(한국 시간) 우리 둘이 보낸 콕·반응 횟수. 줄을 가져오지 않고 DB가 한 번에 세어서, 몇 번을 눌러도 정확해요. */
export async function todayPings(supabase: Supabase) {
  const { data } = await supabase.rpc("ping_counts", { since: new Date(`${todayKST()}T00:00:00+09:00`).toISOString() });
  const rows = (data ?? []) as PingCount[];
  return {
    pokes: (from: string | undefined) => rows.find((r) => r.from_id === from && r.kind === "poke")?.n ?? 0,
    /** 반응 종류별 횟수 */
    reacts: (from: string): Record<string, number> =>
      Object.fromEntries(REACTS.map((x) => [x.key, rows.find((r) => r.from_id === from && r.kind === "react" && r.value === x.key)?.n ?? 0])),
  };
}
