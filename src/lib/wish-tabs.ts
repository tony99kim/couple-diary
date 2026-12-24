import "server-only";
import { cache } from "react";
import { getPeople } from "@/lib/data";
import { mergeTabs, type WishKindRow, type WishTab } from "@/lib/wish";

/** 우리가 만든 위시 분류와, 내가 정한 탭 순서. 표가 아직 없으면(SQL 실행 전) 기본 탭만 나와요. */
export const getWishTabs = cache(async (): Promise<{ custom: WishKindRow[]; tabs: WishTab[] }> => {
  const { user, supabase } = await getPeople();
  const [kinds, settings] = await Promise.all([
    supabase.from("wish_kinds").select("key, label, emoji").order("created_at").order("key"),
    supabase.from("wish_settings").select("tabs").eq("user_id", user.id).maybeSingle(),
  ]);
  const custom = (kinds.data ?? []) as WishKindRow[];
  return { custom, tabs: mergeTabs(settings.data?.tabs, custom) };
});
