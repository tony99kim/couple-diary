import { createAdminClient } from "@/lib/supabase/admin";
import { sendPush } from "@/lib/push";
import { todayKST } from "@/lib/time";

// Vercel Cron이 매일 밤 9시 30분(KST)에 호출해요. 오늘 기도를 아직 안 쓴 사람에게 알림.
export async function GET(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return Response.json({ skipped: "no secret key" });

  const today = todayKST();
  const [{ data: profiles }, { data: prayers }] = await Promise.all([
    admin.from("profiles").select("id, nickname"),
    admin.from("prayers").select("author_id").eq("for_date", today),
  ]);
  const done = new Set((prayers ?? []).map((p) => p.author_id));
  const all = profiles ?? [];

  await Promise.all(
    all
      .filter((p) => !done.has(p.id))
      .map((p) => {
        const partner = all.find((o) => o.id !== p.id);
        return sendPush([p.id], {
          title: "🙏 오늘 하루 마무리",
          body: `${partner?.nickname ?? "우리"}를 위한 기도 한 줄 남겨 줄래요?`,
          url: "/",
          tag: "reminder",
        });
      }),
  );
  return Response.json({ ok: true, reminded: all.length - done.size });
}
