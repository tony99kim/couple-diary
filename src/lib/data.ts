import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";

export type Profile = {
  id: string;
  nickname: string | null;
  mood_emoji: string | null;
  mood_text: string | null;
  mood_updated_at: string | null;
};

export function displayName(p: Profile | null | undefined) {
  return p?.nickname || "누군가";
}

/** 나와 상대방 프로필 */
export async function getPeople() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, nickname, mood_emoji, mood_text, mood_updated_at");
  const profiles = (data ?? []) as Profile[];
  const me = profiles.find((p) => p.id === user.id) ?? {
    id: user.id,
    nickname: user.email.split("@")[0],
    mood_emoji: null,
    mood_text: null,
    mood_updated_at: null,
  };
  const partner = profiles.find((p) => p.id !== user.id) ?? null;
  return { user, me, partner, supabase };
}
