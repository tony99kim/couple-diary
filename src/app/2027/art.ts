import type { SpriteFrame } from "../100/sprites";

/** 새해 편지의 도트 그림. 글자 하나가 한 칸이고, 점(.)은 빈칸이에요. */
export type Art = { w: number; h: number; paths: SpriteFrame };
const INK = "#2b2124";

/** 글자 그림을 SVG 경로로. outline을 주면 바깥 한 칸을 테두리로 둘러요. */
export function toArt(src: string[], pal: Record<string, string>, outline?: string): Art {
  let rows = src;
  let colors = pal;
  if (outline) {
    const w = src[0].length + 2;
    const pad = [".".repeat(w), ...src.map((r) => `.${r}.`), ".".repeat(w)];
    const at = (x: number, y: number) => (pad[y]?.[x] ?? ".") !== ".";
    rows = pad.map((r, y) => [...r].map((c, x) => (c === "." && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) ? "#" : c)).join(""));
    colors = { ...pal, "#": outline };
  }
  const d = new Map<string, string>();
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; ) {
      let end = x + 1;
      while (r[end] === r[x]) end++;
      const fill = colors[r[x]];
      if (fill) d.set(fill, `${d.get(fill) ?? ""}M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return { w: rows[0].length, h: rows.length, paths: [...d] };
}

const RABBIT = [
  ".ww....ww.",
  ".wp....pw.",
  ".wp....pw.",
  ".wp....pw.",
  ".ww....ww.",
  ".wwwwwwww.",
  "wwwwwwwwww",
  "wwewwwweww",
  "wwewwwweww",
  "wcwwnnwwcw",
  ".wwwwwwww.",
  ".ssssssss.",
  ".wwwwwwSs.",
  "wwwwwwwSsw",
  "wwwwwwwwww",
  ".ww.WW.ww.",
];
const rabbit = (fur: string, shade: string, scarf: string, scarf2: string) =>
  toArt(RABBIT, { w: fur, W: shade, p: "#f7b3be", c: "#f9c3c8", n: "#e88a98", e: INK, s: scarf, S: scarf2 }, INK);

export const rabbits = {
  blue: rabbit("#fffaf4", "#e6dcd6", "#5b86c9", "#40649f"),
  pink: rabbit("#fffaf4", "#e6dcd6", "#ef7d98", "#c95774"),
  brown: rabbit("#d9ae86", "#bd8f67", "#6aa57c", "#4c845f"),
  gray: rabbit("#c9c6cf", "#a9a5b3", "#f0b850", "#cc9230"),
};

/** 편지지 위로 빼꼼 내다보는 토끼 (얼굴까지만) */
export const peek = toArt([...RABBIT.slice(0, 10), "wwwwwwwwww"], { w: "#fffaf4", p: "#f7b3be", c: "#f9c3c8", n: "#e88a98", e: INK }, INK);

export const sheep = toArt(
  [
    ".....rrr.rrr.....",
    "...rrrrrrrrrrr...",
    "..rrrRrrrrrRrrr..",
    ".yyyrrrrrrrrryyy.",
    "yyYyyfrrfrrfyyYyy",
    "yYyYyfffffffyYyYy",
    "yyYyyfefffefyyYyy",
    ".yyyffefffeffyyy.",
    "...fcffnnnffcf...",
    "...rfffffffffr...",
    "..rrrrfffffrrrr..",
    ".rrrRrrryrrrRrrr.",
    ".rrrrrryYyrrrrrr.",
    "rrRrrrrryrrrrRrrr",
    "rrrrrRrrrrrRrrrrr",
    ".rrrrrrrrrrrrrrr.",
    "..rrrRrrrrrRrrr..",
    "...kkk.....kkk...",
    "...kkk.....kkk...",
  ],
  { r: "#e4574f", R: "#bf3b3d", y: "#ffd269", Y: "#d99b34", f: "#fff0dc", e: INK, c: "#f9b3a6", n: "#c9707f", k: "#5a3a34" },
  INK,
);

export const house = toArt(
  [
    "..............ccc.....",
    "..........ww..ccc.....",
    ".........wwwwwccc.....",
    "........wwwwwwwwc.....",
    ".......wwwrrrrwwww....",
    "......wwrrrrrrrrwww...",
    ".....wwrrrrrrrrrrwww..",
    "....wrrrrrrrrrrrrrrww.",
    "...wrrrrrrrrrrrrrrrrww",
    "..rrrrrrrrrrrrrrrrrrrr",
    "....hhhhhhhhhhhhhhhh..",
    "....hyyyyhhhhhhyyyyh..",
    "....hyYyyhddddhyYyyh..",
    "....hyyyyhddddhyyyyh..",
    "....hyyYyhddddhyyYyh..",
    "....hhhhhhdddkhhhhhh..",
    "....HHHHHHddddHHHHHH..",
    "....HHHHHHddddHHHHHH..",
  ],
  { c: "#8d5b55", w: "#ffffff", r: "#b6504f", h: "#f5dcb9", H: "#ddb98f", y: "#ffd76b", Y: "#fff3c0", d: "#7a4a3c", k: "#ffd269" },
  INK,
);

export const pouch = toArt(
  [
    "...rr..rr...",
    "..rrrrrrrr..",
    "...rrrrrr...",
    "..yyyyyyyy..",
    "...rrrrrr.y.",
    "..rrrrrrrry.",
    ".rrrryyrrrrY",
    "rrrryyyyrrrr",
    "rrryyRRyyrrr",
    "rrrryyyyrrrr",
    "rrrrryyrrrrr",
    ".RrrrrrrrrR.",
    "..RRRRRRRR..",
  ],
  { r: "#e4574f", R: "#bf3b3d", y: "#ffd269", Y: "#d99b34" },
  INK,
);

export const heart = toArt([".rr.rr.", "rwrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."], { r: "#ef6d86", w: "#ffd3db" });
export const carrot = toArt(["g.g.g.", ".ggg..", ".ooo..", "ooOo..", ".oooo.", ".Ooo..", "..oo..", "..o..."], { g: "#6aa57c", o: "#f28b3c", O: "#d06f24" });
export const star = toArt(["..y..", ".yyy.", "yyyyy", ".yyy.", "..y.."], { y: "#ffd269" });
/** 토끼 발자국 */
export const paw = toArt(["..f....", "....f..", ".......", "ff...ff", "ff...ff", "ff...ff", "ff...ff"], { f: "currentColor" });

/** 펼친 성경 */
export const book = toArt(
  [
    ".wwwwww..wwwwww.",
    "wwwwwwwwwwwwwwww",
    "wllllwwWWwwllllw",
    "wwwwwwwWWwwwwwww",
    "wllllwwWWwwllllw",
    "wwwwwwwWWwwwwwww",
    "wllllwwWWwwllllw",
    "wwwwwwwWWwwwwwww",
    "bwwwwwwrrwwwwwwb",
    "bbbbbbbrrbbbbbbb",
    ".......rr.......",
  ],
  { w: "#fffaf0", W: "#e6d8bf", l: "#cdb99c", b: "#7a4a3c", r: "#e4574f" },
  INK,
);

const disc = (r: number, paint: (x: number, y: number) => string) =>
  Array.from({ length: r * 2 }, (_, y) => Array.from({ length: r * 2 }, (_, x) => (Math.hypot(x - r + 0.5, y - r + 0.5) < r ? paint(x, y) : ".")).join(""));

/** 달 속에서 떡방아 찧는 토끼 */
const MOON_RABBIT = [
  ".bb.bb.......",
  ".bb.bb.......",
  ".bb.bb..rrrr.",
  ".bbbbb..rrrr.",
  "bbbbbbbbbr...",
  ".bbbb....r...",
  "bbbbbb.......",
  "bbbbbbb.rrrrr",
  "bbbbbbb..rrr.",
  ".bb.bb..rrrrr",
];
export const moon = toArt(
  disc(13, (x, y) => {
    const c = MOON_RABBIT[y - 8]?.[x - 6] ?? ".";
    if (c !== ".") return c;
    return x > 19 && Math.hypot(x - 10, y - 11) > 12 ? "s" : "m";
  }),
  { m: "#fff0bd", s: "#f3d992", b: "#cfa45a", r: "#e2c07a" },
);

export const sun = toArt(disc(22, (x, y) => (Math.hypot(x - 21.5, y - 21.5) < 18 ? "a" : "b")).slice(0, 26), { a: "#ffc24f", b: "#ffd77f" });

const DIGIT = {
  "2": [".###.", "##.##", "...##", "..##.", ".##..", "##...", "#####"],
  "0": [".###.", "##.##", "##.##", "##.##", "##.##", "##.##", ".###."],
  "6": [".###.", "##...", "##...", "####.", "##.##", "##.##", ".###."],
  "7": ["#####", "...##", "...##", "..##.", "..##.", ".##..", ".##.."],
};
export const digits = Object.fromEntries(Object.entries(DIGIT).map(([k, r]) => [k, toArt(r, { "#": "currentColor" })])) as Record<keyof typeof DIGIT, Art>;
