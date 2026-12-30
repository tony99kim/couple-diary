import "server-only";
import { connection } from "next/server";
import type { DotSkin } from "@/lib/dot";
import { createAdminClient } from "@/lib/supabase/admin";
import { sprites, SPRITE_H, SPRITE_W } from "../100/sprites";
import { toArt, type Art } from "./art";

export type Friends = { tae: Art[]; ju: Art[] };

const fallback = (who: "tae" | "ju"): Art[] => sprites[who].map((paths) => ({ w: SPRITE_W, h: SPRITE_H, paths }));

async function coat(key: string): Promise<Art[] | null> {
  const { data } = (await createAdminClient()
    ?.from("dot_friends")
    .select("sheet")
    .contains("sheet", JSON.stringify([{ key }]))
    .limit(1)
    .maybeSingle()) ?? { data: null };
  const skin = (data?.sheet as DotSkin[] | undefined)?.find((s) => s.key === key);
  return skin ? skin.frames.map((rows) => toArt(rows, skin.pal)) : null;
}

/**
 * 겨울 코트를 입은 두 사람. 캐릭터 그림은 공개 저장소에 두지 않아서 DB에서 코트 그림만 꺼내 와요.
 * 못 가져오면 100일 편지의 캐릭터가 대신 나와서, 편지가 비어 보이지 않아요.
 */
export async function getFriends(): Promise<Friends> {
  await connection();
  const [tae, ju] = await Promise.all(["tae-coat", "coat"].map((key) => coat(key).catch(() => null)));
  return { tae: tae ?? fallback("tae"), ju: ju ?? fallback("ju") };
}
