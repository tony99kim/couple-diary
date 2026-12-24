import { createAdminClient, readAll } from "@/lib/supabase/admin";
import { sendPush } from "@/lib/push";
import { todayKST } from "@/lib/time";
import { REMIND_DAYS, buildCycle, type Period } from "@/lib/cycle";

// Vercel Cron이 매일 아침 9시대(KST)에 호출해요. 예정일 3일 전과 1일 전에만 알려요.
// 잠금 화면에 뜨는 글이라 "월경" 같은 말은 쓰지 않아요.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return Response.json({ skipped: "no secret key" });

  const today = todayKST();
  const [{ data: profiles }, { data: settings }, { data: periods }] = await Promise.all([
    readAll((from, to) => admin.from("profiles").select("id, nickname, gender, couple_id").order("id").range(from, to)),
    readAll((from, to) => admin.from("cycle_settings").select("user_id, usual_cycle, usual_period, track_ovulation, share_dates").order("user_id").range(from, to)),
    readAll((from, to) => admin.from("cycle_periods").select("user_id, start_on, end_on").order("start_on", { ascending: false }).order("id").range(from, to)),
  ]);
  if (!profiles || !settings || !periods) return Response.json({ skipped: "read failed" }, { status: 500 });

  let sent = 0;
  for (const s of settings) {
    const owner = profiles.find((p) => p.id === s.user_id);
    // 남자를 고른 사람은 보기만 해요. 전에 잘못 켠 기록으로는 알리지 않아요.
    if (!owner || owner.gender === "m") continue;
    const own = periods.filter((p) => p.user_id === s.user_id) as Period[];
    const { daysLeft, next } = buildCycle({ periods: own, usual_cycle: s.usual_cycle, usual_period: s.usual_period, ovulation: s.track_ovulation }, today);
    if (!next || daysLeft === null || !REMIND_DAYS.includes(daysLeft)) continue;
    const when = daysLeft === 1 ? "내일쯤" : `${daysLeft}일 뒤쯤`;
    const partner = profiles.find((p) => p.id !== owner.id && p.couple_id === owner.couple_id);
    const name = owner.nickname || "상대방";
    await Promise.all([
      sendPush([s.user_id], { title: "🌷 내 챙김 달력", body: `${when} 예정일이에요. 미리 챙겨 두세요.`, url: "/cycle", tag: "cycle" }),
      s.share_dates && partner ? sendPush([partner.id], { title: `🌷 ${name} 챙김 달력`, body: `${when} 예정일이에요. 챙길 것을 미리 볼까요?`, url: "/cycle", tag: "cycle" }) : null,
    ]);
    sent++;
  }
  return Response.json({ ok: true, sent });
}
