import "server-only";
import * as webpush from "web-push";
import { pushKindOf } from "@/lib/push-kinds";
import { createAdminClient } from "@/lib/supabase/admin";

/** quiet: 같은 tag 알림을 소리·진동 없이 조용히 바꿔요 */
export type PushPayload = { title: string; body: string; url?: string; tag?: string; quiet?: boolean };

function configured() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:noreply@example.com",
    pub,
    priv,
  );
  return true;
}

/** userIds에게 푸시 알림. 설정이 안 돼 있으면 조용히 넘어가요. */
export async function sendPush(userIds: string[], payload: PushPayload) {
  if (userIds.length === 0 || !configured()) return;
  const admin = createAdminClient();
  if (!admin) return;

  // 받는 사람이 끈 종류면 휴대폰 알림은 안 보내요 (앱 안 알림함에는 그대로 남아요). 못 읽으면 평소처럼 보내요.
  const kind = pushKindOf(payload.tag);
  const [{ data: subs }, { data: off }] = await Promise.all([
    admin.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", userIds),
    kind ? admin.from("push_off").select("user_id").eq("kind", kind).in("user_id", userIds) : Promise.resolve({ data: null }),
  ]);
  const muted = new Set((off ?? []).map((o) => o.user_id));

  await Promise.all(
    (subs ?? []).filter((s) => !muted.has(s.user_id)).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ ...payload, kind }), // kind: 알림에 넣을 그림 (public/sw.js)
          { TTL: 60 * 60 * 24, urgency: "high" },
        );
      } catch (err: unknown) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        }
      }
    }),
  );
}
