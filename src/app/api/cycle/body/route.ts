import { NextResponse } from "next/server";
import { BODY_COLUMNS, DID_WINDOW, bodyNow, didOptions, emptyDay, type BodyDay } from "@/lib/body";
import { BODY_CONSENT_FROM } from "@/lib/consent";
import { addDays } from "@/lib/cycle";
import { getPeople } from "@/lib/data";

/**
 * 홈의 "점심 컨디션 어때요?" 한 줄. 홈은 이 기기에 저장되는 화면이라 거기에 넣지 않고, 기록하는 사람에게만 여기서 따로 줘요.
 * 기록하지 않는 사람이면 null이에요.
 */
export async function GET() {
  const { user, me, supabase } = await getPeople();
  const now = bodyNow();
  const reply = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  if (me.gender !== "f") return reply(null);
  const [settings, row, consent, did] = await Promise.all([
    supabase.from("cycle_settings").select("usual_sleep").eq("user_id", user.id).maybeSingle(),
    supabase.from("cycle_days").select(BODY_COLUMNS).eq("user_id", user.id).eq("day", now.day).maybeSingle(),
    supabase.from("consents").select("version").eq("kind", "cycle").is("withdrawn_at", null).gte("version", BODY_CONSENT_FROM).limit(1),
    // "한 일"은 저녁에만 홈에서 물어봐요
    now.slot === "pm" ? supabase.from("cycle_days").select("day, did").eq("user_id", user.id).gte("day", addDays(now.day, -DID_WINDOW)).neq("did", "{}") : null,
  ]);
  if (!settings.data || row.error || consent.error) return reply(null);
  return reply({ slot: now.slot, day: (row.data as BodyDay | null) ?? emptyDay(now.day), agreed: consent.data.length > 0, did: didOptions(did?.data ?? [], now.day), usualSleep: settings.data.usual_sleep });
}
