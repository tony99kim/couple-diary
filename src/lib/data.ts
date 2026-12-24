import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";

export type Profile = {
  id: string;
  nickname: string | null;
  mood_emoji: string | null;
  mood_text: string | null;
  mood_updated_at: string | null;
  mood_need: string | null;
  mood_energy: number | null;
  mood_love: number | null;
};

export function displayName(p: Profile | null | undefined) {
  return p?.nickname || "상대방";
}

/** 생리 달력을 보기만 하는 사람인지. 그러면 기록을 시작하는 화면을 보여 주지 않아요. (열이 아직 없으면 false) */
export const isCycleViewer = cache(async () => {
  const { user, supabase } = await getPeople();
  const { data } = await supabase.from("profiles").select("cycle_view").eq("id", user.id).maybeSingle();
  return data?.cycle_view === true;
});

/** 나와 상대방 프로필 */
export const getPeople = cache(async () => {
  const [user, supabase] = await Promise.all([getCurrentUser(), createClient()]);
  const { data } = await supabase
    .from("profiles")
    .select("id, nickname, mood_emoji, mood_text, mood_updated_at, mood_need, mood_energy, mood_love");
  const profiles = (data ?? []) as Profile[];
  const me = profiles.find((p) => p.id === user.id) ?? {
    id: user.id,
    nickname: user.email.split("@")[0],
    mood_emoji: null,
    mood_text: null,
    mood_updated_at: null,
    mood_need: null,
    mood_energy: null,
    mood_love: null,
  };
  const partner = profiles.find((p) => p.id !== user.id) ?? null;
  return { user, me, partner, supabase };
});
