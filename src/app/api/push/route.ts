import { getPeople } from "@/lib/data";

// 휴대폰이 알림 구독을 새로 바꿨을 때 서비스워커가 여기로 알려 줘요.
export async function POST(request: Request) {
  const { user, supabase } = await getPeople();
  const body = (await request.json().catch(() => null)) as {
    oldEndpoint?: string | null;
    subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  } | null;
  const sub = body?.subscription;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return new Response("Bad request", { status: 400 });

  if (body?.oldEndpoint && body.oldEndpoint !== sub.endpoint) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", body.oldEndpoint);
  }
  await supabase.from("push_subscriptions").upsert({
    endpoint: sub.endpoint,
    user_id: user.id,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
  });
  return Response.json({ ok: true });
}
