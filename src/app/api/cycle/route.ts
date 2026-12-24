import { NextResponse } from "next/server";
import { displayName, getGenders, getPeople } from "@/lib/data";
import { buildCycle, viewShared, type SharedCycle } from "@/lib/cycle";
import { todayKST } from "@/lib/time";

/**
 * 일정을 잡을 때 보는 월경 예정 기간. 내 기록이거나, 상대가 보여 주기로 한 날짜예요.
 * 일정 화면은 이 기기에 저장되고 둘이 함께 보는 곳이라, 거기에 넣지 않고 여기서 보는 사람에게만 따로 줘요.
 */
export async function GET() {
  const { user, partner, supabase } = await getPeople();
  const [genders, settings, periods, shared] = await Promise.all([
    getGenders(),
    supabase.from("cycle_settings").select("usual_cycle, usual_period, share_dates").eq("user_id", user.id).maybeSingle(),
    supabase.from("cycle_periods").select("start_on, end_on").eq("user_id", user.id).order("start_on", { ascending: false }).limit(500),
    supabase.rpc("partner_cycle"),
  ]);
  const today = todayKST();
  const theirs = genders.partner === "m" ? null : (shared.data as SharedCycle | null);
  let view = null;
  let name: string | null = null;
  let sharedWith: string | null = null;
  if (genders.mine === "f" && settings.data) {
    view = buildCycle({ periods: periods.data ?? [], ...settings.data, ovulation: false }, today);
    if (settings.data.share_dates && partner) sharedWith = displayName(partner);
  } else if (genders.mine && theirs?.dates) {
    view = viewShared({ ...theirs, ovulation: false }, today);
    name = displayName(partner);
  }
  const days = view ? Object.keys(view.marks).filter((d) => d >= today) : [];
  return NextResponse.json({ name, sharedWith, days }, { headers: { "Cache-Control": "no-store" } });
}
