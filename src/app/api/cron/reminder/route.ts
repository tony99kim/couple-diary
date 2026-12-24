import { createAdminClient, readAll } from "@/lib/supabase/admin";
import { sendPush } from "@/lib/push";
import { todayKST } from "@/lib/time";
import { josa } from "@/lib/josa";

// Vercel Cron이 매일 밤 9시 30분(KST)에 호출해요. 오늘 기도를 아직 안 쓴 사람에게 알림.
export async function GET(request: Request) {
  // 비밀값이 비어 있으면 "Bearer undefined"로 누구나 부를 수 있으니 막아요
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return Response.json({ skipped: "no secret key" });

  const today = todayKST();
  const [{ data: all }, { data: prayers }] = await Promise.all([
    readAll((from, to) => admin.from("profiles").select("id, nickname, couple_id").order("id").range(from, to)),
    readAll((from, to) => admin.from("prayers").select("author_id").eq("for_date", today).order("id").range(from, to)),
  ]);
  // 못 읽었는데 보내면 이미 쓴 사람에게도 가요
  if (!all || !prayers) return Response.json({ skipped: "read failed" }, { status: 500 });
  const done = new Set(prayers.map((p) => p.author_id));

  await Promise.all(
    all
      .filter((p) => !done.has(p.id))
      .map((p) => {
        const partner = all.find((o) => o.id !== p.id && o.couple_id === p.couple_id);
        return sendPush([p.id], {
          title: "🙏 오늘 하루 마무리",
          body: `${josa(partner?.nickname || "우리", "을/를")} 위한 기도 한 줄 남겨 줄래요?`,
          url: "/",
          tag: "reminder",
        });
      }),
  );
  return Response.json({ ok: true, reminded: all.length - done.size });
}
