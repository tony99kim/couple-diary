import { getPeople, displayName } from "@/lib/data";
import { todayKST } from "@/lib/time";
import { buildCycle, headline, viewShared, type Period, type SharedCycle } from "@/lib/cycle";

export type CycleCardData = { state: "off" } | { state: "new" } | { state: "show"; title: string; big: string; sub: string };

/** 홈의 달력 카드. 홈 화면은 휴대폰에 저장돼서(오프라인용), 이 내용은 따로 불러와 저장되지 않게 해요. */
export async function GET() {
  const { user, partner, supabase } = await getPeople();
  const [settings, periods, shared] = await Promise.all([
    supabase.from("cycle_settings").select("usual_cycle, usual_period, track_ovulation").eq("user_id", user.id).maybeSingle(),
    supabase.from("cycle_periods").select("start_on, end_on").eq("user_id", user.id).order("start_on", { ascending: false }).limit(500),
    supabase.rpc("partner_cycle"),
  ]);
  const reply = (data: CycleCardData) => Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
  if (settings.error || periods.error || shared.error) return reply({ state: "off" });
  const today = todayKST();
  const card = (name: string, h: ReturnType<typeof headline>) => reply({ state: "show", title: name ? `${name} ${h.label}` : h.label, big: h.big, sub: h.sub });
  const mine = settings.data;
  if (mine) return card("", headline(buildCycle({ periods: (periods.data ?? []) as Period[], ...mine, ovulation: mine.track_ovulation }, today), true));
  const theirs = shared.data as SharedCycle | null;
  if (!theirs) return reply({ state: "new" });
  if (theirs.dates) return card(displayName(partner), headline(viewShared(theirs, today), false));
  return reply({ state: "show", title: `${displayName(partner)} 달력`, big: "몸 상태 보기", sub: "" });
}
