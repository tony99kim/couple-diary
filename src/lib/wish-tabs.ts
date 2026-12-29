import "server-only";
import { cache } from "react";
import { getMe } from "@/lib/data";
import { kindsWith, mergeTabs, toPickForm, wishMeta, type WishKindRow, type WishTab } from "@/lib/wish";

/** 우리가 만든 위시 분류와, 내가 정한 탭 순서. 표가 아직 없으면(SQL 실행 전) 기본 탭만 나와요. */
export const getWishTabs = cache(async (): Promise<{ custom: WishKindRow[]; tabs: WishTab[] }> => {
  const { user, supabase } = await getMe();
  const [kinds, settings] = await Promise.all([
    supabase.from("wish_kinds").select("key, label, emoji, form").order("created_at").order("key"),
    supabase.from("wish_settings").select("tabs").eq("user_id", user.id).maybeSingle(),
  ]);
  const custom = (kinds.data ?? []).map((k): WishKindRow => ({ ...k, form: toPickForm(k.form) }));
  return { custom, tabs: mergeTabs(settings.data?.tabs, custom) };
});

/** 일정에 넣을 수 있는 위시 (가고 싶은 곳, 먹고 싶은 것, 같은 형식으로 만든 분류) */
export async function getPlanWishes() {
  const [{ supabase }, { custom }] = await Promise.all([getMe(), getWishTabs()]);
  const { data } = await supabase
    .from("wishes")
    .select("id, kind, title, url, area")
    .in("kind", kindsWith(custom, (m) => m.area))
    .eq("done", false)
    .order("created_at", { ascending: false })
    .limit(300);
  return (data ?? []).map(({ kind, ...w }) => ({ ...w, emoji: wishMeta(kind, custom)?.emoji ?? "📍" }));
}
