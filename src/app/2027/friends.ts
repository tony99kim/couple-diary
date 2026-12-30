import "server-only";
import { connection } from "next/server";
import type { DotSkin } from "@/lib/dot";
import { hanbokArt } from "@/lib/dot-draw";
import { createAdminClient } from "@/lib/supabase/admin";
import { sprites, SPRITE_H, SPRITE_W } from "../100/sprites";
import { toArt, type Art } from "./art";

type Pair = { tae: Art[]; ju: Art[] };
/** 마지막 밤에는 겨울 코트, 새해 첫 아침에는 한복 */
export type Friends = { coat: Pair; hanbok: Pair };
type Looks = { coat: Art[]; hanbok: Art[] };

function fallback(who: "tae" | "ju"): Looks {
  const art = sprites[who].map((paths) => ({ w: SPRITE_W, h: SPRITE_H, paths }));
  return { coat: art, hanbok: art };
}

async function looks(key: string): Promise<Looks | null> {
  const { data } = (await createAdminClient()
    ?.from("dot_friends")
    .select("sheet")
    .contains("sheet", JSON.stringify([{ key }]))
    .limit(1)
    .maybeSingle()) ?? { data: null };
  const skin = (data?.sheet as DotSkin[] | undefined)?.find((s) => s.key === key);
  if (!skin) return null;
  return {
    coat: skin.frames.map((rows) => toArt(rows, skin.pal)),
    hanbok: skin.frames.map((_, i) => {
      const { rows, pal } = hanbokArt(skin, i);
      return toArt(rows, pal);
    }),
  };
}

/**
 * 두 사람의 캐릭터. 그림은 공개 저장소에 두지 않아서 DB에서 코트 그림만 꺼내 오고, 한복은 그 그림의 옷만 갈아입혀요.
 * 못 가져오면 100일 편지의 캐릭터가 대신 나와서, 편지가 비어 보이지 않아요.
 */
export async function getFriends(): Promise<Friends> {
  await connection();
  const [t, j] = await Promise.all(["tae-coat", "coat"].map((key) => looks(key).catch(() => null)));
  const tae = t ?? fallback("tae");
  const ju = j ?? fallback("ju");
  return { coat: { tae: tae.coat, ju: ju.coat }, hanbok: { tae: tae.hanbok, ju: ju.hanbok } };
}
