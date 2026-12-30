import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import type { Dot, DotLine } from "@/lib/dot";
import { DOT_LINES_MAX } from "@/lib/limits";

export type Profile = {
  id: string;
  nickname: string | null;
  mood_emoji: string | null;
  mood_text: string | null;
  mood_updated_at: string | null;
  mood_need: string | null;
  mood_energy: number | null;
  mood_love: number | null;
  /** 안 골랐으면 null */
  gender: Gender | null;
  /** "MM-DD"나 "YYYY-MM-DD" */
  birthday: string | null;
  /** 사귄 날. 두 사람 줄에 같은 값이 들어 있어요 */
  together_since: string | null;
};

export function displayName(p: Profile | null | undefined) {
  return p?.nickname || "상대방";
}

export type Gender = "f" | "m";

/** 로그인한 나와 DB 연결만. 프로필(이름, 상대)이 필요 없는 곳에서는 getPeople 대신 이걸 써서 DB에 한 번 덜 다녀와요. */
export async function getMe() {
  const [user, supabase] = await Promise.all([getCurrentUser(), createClient()]);
  return { user, supabase };
}

/** 나와 상대방 프로필. DB 권한(RLS)이 나와 같은 공간의 사람만 돌려줘서, 나 말고 있으면 그 사람이 상대예요. */
export const getPeople = cache(async () => {
  const { user, supabase } = await getMe();
  const { data } = await supabase
    .from("profiles")
    .select("id, nickname, mood_emoji, mood_text, mood_updated_at, mood_need, mood_energy, mood_love, gender, birthday, together_since");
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
    gender: null,
    birthday: null,
    together_since: null,
  };
  const partner = profiles.find((p) => p.id !== user.id) ?? null;
  const since = me.together_since ?? partner?.together_since ?? null;
  return { user, me, partner, since, supabase };
});

/** 마음 칸의 도트 친구. DB에 줄이 있는 사람만 있고, 없으면(다른 커플, SQL 실행 전) null이라 화면에 아무것도 안 나와요. */
export const getDots = cache(async (): Promise<{ mine: Dot | null; partner: Dot | null }> => {
  const { user, partner, supabase } = await getPeople();
  const { data } = await supabase.from("dot_friends").select("user_id, sheet, skin, prop, bg, glasses");
  const of = (id: string | undefined) => ((data ?? []).find((d) => d.user_id === id && d.sheet?.length) ?? null) as Dot | null;
  return { mine: of(user.id), partner: of(partner?.id) };
});

/** 캐릭터에게 알려 준 유행어 (새것부터). SQL 실행 전이면 빈 목록이라 말풍선이 안 나와요. */
export async function getDotLines(): Promise<DotLine[]> {
  const { supabase } = await getMe();
  const { data } = await supabase.from("dot_lines").select("id, text, says").order("created_at", { ascending: false }).limit(DOT_LINES_MAX);
  return (data ?? []) as DotLine[];
}
