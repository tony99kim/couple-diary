import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { todayKST } from "@/lib/time";

export const ASK_TAG = "note-ask";

/** 오늘 이미 "나에 대해 알려줘"를 보냈는지. 상대 알림함은 직접 못 읽어서 내가 보낸 것만 서버에서 확인해요. 확인하지 못하면 null. */
export async function askedToday(from: string, to: string): Promise<boolean | null> {
  const { count, error } =
    (await createAdminClient()
      ?.from("notices")
      .select("id", { count: "exact", head: true })
      .eq("from_id", from)
      .eq("to_id", to)
      .eq("tag", ASK_TAG)
      .gte("created_at", `${todayKST()}T00:00:00+09:00`)) ?? { count: null, error: true };
  return error ? null : (count ?? 0) > 0;
}
