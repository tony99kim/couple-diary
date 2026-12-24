import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import type { Dot } from "@/lib/dot";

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

export type Gender = "f" | "m";

/** 두 사람이 고른 성별. 안 골랐으면 null이에요. (성별 열이 아직 없으면 null이 아니라 undefined) */
export const getGenders = cache(async (): Promise<{ mine?: Gender | null; partner?: Gender | null }> => {
  const { user, partner, supabase } = await getPeople();
  const { data, error } = await supabase.from("profiles").select("id, gender");
  if (error) return {};
  const of = (id: string | undefined) => (data.find((p) => p.id === id)?.gender ?? null) as Gender | null;
  return { mine: of(user.id), partner: of(partner?.id) };
});

/** 두 사람의 생일 ("MM-DD"나 "YYYY-MM-DD"). 생일 열이 아직 없으면 undefined라 설정에도 안 나와요. */
export const getBirthdays = cache(async (): Promise<{ mine?: string | null; partner?: string | null }> => {
  const { user, partner, supabase } = await getPeople();
  const { data, error } = await supabase.from("profiles").select("id, birthday");
  if (error) return {};
  const of = (id: string | undefined) => (data.find((p) => p.id === id)?.birthday ?? null) as string | null;
  return { mine: of(user.id), partner: of(partner?.id) };
});

/** 나와 상대방 프로필. DB 권한(RLS)이 나와 같은 공간의 사람만 돌려줘서, 나 말고 있으면 그 사람이 상대예요. */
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

/** 마음 칸의 도트 친구. DB에 줄이 있는 사람만 있고, 없으면(다른 커플, SQL 실행 전) null이라 화면에 아무것도 안 나와요. */
export const getDots = cache(async (): Promise<{ mine: Dot | null; partner: Dot | null }> => {
  const { user, partner, supabase } = await getPeople();
  const { data } = await supabase.from("dot_friends").select("user_id, sheet, skin, prop, bg");
  const of = (id: string | undefined) => ((data ?? []).find((d) => d.user_id === id && d.sheet?.length) ?? null) as Dot | null;
  return { mine: of(user.id), partner: of(partner?.id) };
});
