import { MAX } from "@/lib/limits";
import { MOODS } from "@/lib/mood";
import type { SpecialScene } from "@/lib/special";

/**
 * 도트 친구: 마음 칸에서 걸어 다니는 두 사람만의 캐릭터.
 * 캐릭터 그림(sheet)은 저장소에 없고 DB의 dot_friends에만 있어요. 그 줄이 없는 사람에게는 아무것도 안 보여요.
 */

/** 그림 한 벌. 좌표는 모두 도트 칸 단위예요. */
export type DotSkin = {
  key: string;
  name: string;
  w: number;
  /** 글자 → 색 */
  pal: Record<string, string>;
  /** 서 있기, 왼발 들기, 오른발 들기 */
  frames: string[][];
  skin: string;
  eyes: [number, number];
  ey: number;
  mouth: [number, number];
  cheek: [number, number];
  top: number;
  brow: number;
  /** 그림에 안경이 그려져 있으면 그 안경테 글자 (안경을 벗으면 이 글자를 살색으로 그려요) */
  glass?: string;
  /** 톡 눌렀을 때 드는 것 */
  tap?: { x: number; y: number; rows: string[]; pal: Record<string, string> };
};

export type Dot = { user_id: string; sheet: DotSkin[]; skin: string; prop: string; bg: string; /** null이면 옷 그림 그대로 */ glasses: boolean | null };

/** 캐릭터가 홈에서 말하는 유행어. says가 없으면 두 캐릭터 모두 말해요. */
export type DotLine = { id: string; text: string; says: string | null };
/** 캐릭터가 말할 수 있는 모양으로 다듬은 글. 너무 길거나 링크가 있으면 null */
export function dotText(raw: unknown): string | null {
  const t = String(raw ?? "").replace(/\s+/g, " ").trim();
  return t && t.length <= MAX.dotLine && !/https?:\/\//i.test(t) ? t : null;
}
export const linesOf = (lines: DotLine[], userId: string | undefined) => lines.filter((l) => !l.says || l.says === userId).map((l) => l.text);

export const DOT_PROPS = [
  { key: "none", label: "없음" },
  { key: "ribbon", label: "리본" },
  { key: "santa", label: "산타 모자" },
  { key: "flower", label: "꽃" },
  { key: "cap", label: "야구 모자" },
  { key: "beanie", label: "비니" },
] as const;

export const SEASONS = [
  { key: "spring", label: "봄" },
  { key: "summer", label: "여름" },
  { key: "autumn", label: "가을" },
  { key: "winter", label: "겨울" },
] as const;
export type Season = (typeof SEASONS)[number]["key"];
/** 그릴 수 있는 풍경 전부 */
export type Scene = Season | SpecialScene;

/** auto = 지금 계절에 맞춰 저절로 바뀌어요 */
export const DOT_BGS = [{ key: "auto", label: "지금 계절" }, ...SEASONS] as const;

export const isProp = (v: string) => DOT_PROPS.some((p) => p.key === v);
export const isBg = (v: string) => DOT_BGS.some((b) => b.key === v);
export const skinOf = (sheet: DotSkin[], key: string) => sheet.find((s) => s.key === key) ?? sheet[0];

/** 지금 안경을 쓰고 있는지. 고른 적이 없으면 옷 그림에 그려진 대로예요. */
export const hasGlasses = (skin: DotSkin | undefined, picked: boolean | null) => picked ?? !!skin?.glass;

/** "2026-12-24" → 겨울 */
export function seasonOf(day: string): Season {
  const m = Number(day.slice(5, 7));
  return m === 12 || m <= 2 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
}

export type Eye = "open" | "happy" | "rest" | "line" | "angry" | "heart" | "dizzy" | "big" | "sad";
export type Mouth = "smile" | "open" | "o" | "frown" | "flat" | "wavy";
export type Move = "walk" | "slow" | "run" | "hop" | "dizzy" | "stay";
export type Effect = "heart" | "spark" | "zzz" | "sweat" | "tear" | "mad" | "sick" | "star" | "rice" | "fire";
export type DotLook = { eye: Eye; mouth: Mouth; move: Move; fx?: Effect };

type MoodEmoji = (typeof MOODS)[number][0];
/** 마음마다 표정과 움직임. MOODS에 마음을 더하면 여기도 채워야 해요 (안 채우면 타입 오류가 나요). */
const LOOKS: Record<MoodEmoji, DotLook> = {
  "😊": { eye: "happy", mouth: "smile", move: "walk" },
  "🥰": { eye: "heart", mouth: "smile", move: "walk", fx: "heart" },
  "😆": { eye: "happy", mouth: "open", move: "hop", fx: "spark" },
  "😌": { eye: "rest", mouth: "smile", move: "slow" },
  "😴": { eye: "line", mouth: "o", move: "stay", fx: "zzz" },
  "🥱": { eye: "line", mouth: "o", move: "slow", fx: "sweat" },
  "😢": { eye: "sad", mouth: "frown", move: "slow", fx: "tear" },
  "😤": { eye: "angry", mouth: "frown", move: "run", fx: "mad" },
  "🤒": { eye: "line", mouth: "wavy", move: "slow", fx: "sick" },
  "😵‍💫": { eye: "dizzy", mouth: "wavy", move: "dizzy", fx: "star" },
  "🍚": { eye: "open", mouth: "open", move: "walk", fx: "rice" },
  "🔥": { eye: "big", mouth: "flat", move: "run", fx: "fire" },
};
const CALM: DotLook = { eye: "open", mouth: "smile", move: "walk" };
export const lookOf = (emoji: string | null | undefined): DotLook => LOOKS[emoji as MoodEmoji] ?? CALM;
