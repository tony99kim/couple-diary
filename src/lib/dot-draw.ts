import type { DotLook, DotSkin, Scene } from "@/lib/dot";
import type { Hold, Wear } from "@/lib/special";

/** 도트 친구와 계절 배경을 canvas에 그려요. 단위는 도트 칸이고, px는 한 칸의 크기예요. */

type Ctx = CanvasRenderingContext2D;
type Pal = Record<string, string>;
type Art = { rows: string[]; pal: Pal };
type Put = (x: number, y: number, color: string) => void;

export const STAGE_H = 52;
const INK = "#2b2124";
/** 안경테 */
const FRAME = "#5f5358";
const TEAR = "#6db7f2";
const STAR = "#ffc94a";

// 눈: 3칸×2칸, 왼쪽 눈 기준 (오른쪽은 좌우로 뒤집어요)
const EYES = {
  open: [".e.", ".e."],
  blink: ["...", ".e."],
  happy: [".e.", "e.e"],
  rest: ["e.e", ".e."],
  line: ["...", "eee"],
  angry: ["e..", ".ee"],
  heart: ["r.r", ".r."],
  dizzy0: ["ee.", ".ee"],
  dizzy1: [".ee", "ee."],
  big: ["eee", ".e."],
  sad: [".ee", ".e."],
};
const MOUTHS: Record<DotLook["mouth"], [number, number][]> = {
  smile: [[-1, 0], [0, 1], [1, 1], [2, 0]],
  open: [[-1, 0], [0, 0], [1, 0], [2, 0], [0, 1], [1, 1]],
  o: [[0, 0], [1, 0], [0, 1], [1, 1]],
  frown: [[0, 0], [1, 0], [-1, 1], [2, 1]],
  flat: [[-1, 0], [0, 0], [1, 0], [2, 0]],
  wavy: [[-1, 0], [0, 1], [1, 0], [2, 1]],
};
/** 머리 장식. x, y는 머리 가운데 위에서부터 */
const HEAD: Record<string, Art & { x: number; y: number }> = {
  ribbon: { x: 2, y: -2, rows: ["rr..rr", "rRrrRr", "rr..rr"], pal: { r: "#f0638a", R: "#b93a60" } },
  santa: { x: -6, y: -5, rows: ["......rrrr..", "....rrrrrrr.", "...rrrrrrrww", "..rrrrrrrrww", ".wwwwwwwwww.", ".wwwwwwwwww."], pal: { r: "#d63a4a", w: "#fffaf4" } },
  cone: { x: -3, y: -8, rows: ["...y...", "..yyy..", "...p...", "..pwp..", "..ppp..", ".bpppw.", ".ppbpp.", "wppppbp", "yyyyyyy"], pal: { p: "#ff7fa3", w: "#ffffff", b: "#7fd0f5", y: STAR } },
  antlers: { x: -8, y: -6, rows: ["b..b........b..b", "b..b........b..b", "bbbb........bbbb", "..bb........bb..", "...bb......bb...", "....b......b....", "kk............kk", "kkk..........kkk"], pal: { b: "#8a5a3a", k: "#b07a50" } },
  pumpkin: { x: -5, y: -6, rows: [".....gg....", ".....g.....", "..oOooOoo..", ".oOoooOooo.", "ooOkoOokooo", "ooOooOooooo", ".oOkkkkkoo."], pal: { o: "#f58a2c", O: "#d96f1c", g: "#6a9a4a", k: "#5a2c14" } },
  ghost: { x: -4, y: -7, rows: ["...www...", "..wwwww..", ".wwwwwww.", ".wkwwwkw.", ".wwwwwww.", "wwwwkwwww", "wwwwwwwww", "w.ww.ww.w"], pal: { w: "#fbf7ff", k: "#3b2f4a" } },
  cap: { x: -7, y: -2, rows: ["...bbbbbbbb...", "..bbbbwwbbbb..", ".bbbbbwwbbbbb.", ".bbbbbbbbbbbb.", ".BBBBBBBBBBBBB"], pal: { b: "#4a6db0", B: "#34518a", w: "#ffffff" } },
  beanie: { x: -7, y: -4, rows: ["......ww......", ".....wwww.....", "...gggggggg...", "..gGggGGggGg..", ".gGggGggGggGg.", ".GGGGGGGGGGGG."], pal: { g: "#e5785c", G: "#c25a41", w: "#fff6ea" } },
  flower: { x: 3, y: -1, rows: [".p.p.", "pp.pp", ".pyp.", "pp.pp", ".p.p."], pal: { p: "#ff9fc0", y: STAR } },
};
const FX = {
  heart: { rows: [".r.r.", "rrrrr", ".rrr.", "..r.."], pal: { r: "#f0638a" } },
  zzz: { rows: ["zzzz", "..z.", ".z..", "zzzz"], pal: { z: "#8f8bd6" } },
  mad: { rows: ["r.r", "...", "r.r"], pal: { r: "#e0364f" } },
  star: { rows: [".y.", "yyy", ".y."], pal: { y: STAR } },
  rice: { rows: [".www.", "wwwww", "bbbbb", ".bbb."], pal: { w: "#ffffff", b: "#5a8fd0" } },
  fire: { rows: ["..o..", ".oo..", ".oyo.", "oyyo.", ".oo.."], pal: { o: "#ff7a3d", y: STAR } },
  sweat: { rows: ["t", "t"], pal: { t: TEAR } },
} satisfies Record<string, Art>;

/** 특별한 날 손에 드는 것. 자리는 몸 가운데에서부터 */
const HOLD: Record<Hold, Art & { x: number; y: number }> = {
  pepero: { x: 8, y: 6, rows: ["cc", "cn", "cc", "nc", "cc", "cn", "cc", "bb", "bb", "bb"], pal: { c: "#8a4b32", n: "#f3d9a8", b: "#ecbd78" } },
  choco: { x: -4, y: 14, rows: [".rr.rr.", "rwrrrrr", "yyyyyyy", ".rrrrr.", "..rrr..", "...r..."], pal: { r: "#d63a5a", w: "#ffc6d6", y: STAR } },
  egg: { x: 5, y: 12, rows: [".ww.", "wwww", "ypyp", "pypy", "wwww", ".ww."], pal: { w: "#ff9fc0", p: "#ffffff", y: STAR } },
  basket: { x: -4, y: 13, rows: [".r.oo.g.", "rrroogg.", "rrooopgg", "bBbBbBbB", "BbBbBbBb", ".bBbBbB."], pal: { r: "#e0503f", o: "#f79a3a", g: "#a8cf6a", p: "#8d62b0", b: "#c98f52", B: "#a87038" } },
  bouquet: { x: -5, y: 12, rows: [".pp.rr.yy.", "pppprrryyy", ".ppgrrgyy.", "..wwwwww..", "...wwww...", "...cwwc...", "....ww...."], pal: { p: "#ff9fc0", r: "#e0466a", y: STAR, g: "#7fbf7a", w: "#fffaf0", c: "#f0638a" } },
  candy: { x: 6, y: 6, rows: [".ppp.", "pwwwp", "pwpwp", "pwwpp", ".ppp.", "..s..", "..s..", "..s..", "..s.."], pal: { p: "#ff8fb4", w: "#ffffff", s: "#fff3e0" } },
};

/** 특별한 날 옷 (한복). 위 여섯 줄 아래로 캐릭터 키에 맞게 more를 되풀이하고 end로 끝나요. */
const CHIMA = {
  top: ["..ojjjwsswjjjo..", ".ojjjjjwwjjjjjo.", "ojjjjjjwtjjjjjjo", "ojjojjjttjjjojjo", "ocoorrrtrtrrooco", "osorrRrtrrRrroso"],
  more: "orrrrRrrrrRrrrro",
  end: ["oooooooooooooooo"],
  pal: { o: INK, j: "#fff1bd", w: "#ffffff", s: "#ffe1cf", t: "#c93a5c", c: "#ff8fb0", r: "#f0708f", R: "#d4516f" } as Pal,
};
const BAJI = {
  top: ["..ojjjwsswjjjo..", ".ojjvvvwwvvvjjo.", "ojjjvvvvvvvvjjjo", "ojjovvvyvvvvojjo", "ocoovvvyvvvvooco", "osobbbbbbbbbboso"],
  more: "..obbbboobbbbo..",
  end: ["..obbbo..obbbo..", "..ottto..ottto..", "..oooo....oooo.."],
  pal: { o: INK, j: "#e3eefb", w: "#ffffff", s: "#fde3d5", v: "#4a6db0", y: STAR, c: "#4a6db0", b: "#f1e8da", t: "#4a6db0" } as Pal,
};
/** 크리스마스 옷: 산타와 루돌프 */
// 여자 산타: 털 달린 짧은 망토, 퍼지는 원피스, 부츠. 앞으로 내려온 긴 머리(h)도 같이 그려요
const SANTA = {
  top: ["..ohhwwyywwhho..", ".orhhrrwwrrhhro.", "orrhrrrwwrrrhrro", "owwhwwwwwwwwhwwo", "osohrrrrrrrrhoso", ".oorrkkyykkrroo."],
  more: ".orrrrrrrrrrrro.",
  end: ["owwwwwwwwwwwwwwo", "...osso..osso...", "...obbo..obbo...", "...oooo..oooo..."],
  pal: { o: INK, r: "#d63a4a", w: "#fffaf4", k: "#3a2a2c", y: STAR, s: "#fde3d5", h: "#3b3034", b: "#8a4a34" } as Pal,
};
const RUDOLPH = {
  top: ["..orrrrrrrrrro..", ".obbbbbyybbbbbo.", "obbbbccccccbbbbo", "obbobccccccbobbo", "okkobccccccbokko", ".ooobccccccbooo."],
  more: "..obbbboobbbbo..",
  end: ["..obbbo..obbbo..", "..okkko..okkko..", "..oooo....oooo.."],
  pal: { o: INK, r: "#d63a4a", b: "#b07a50", c: "#f3dfbd", k: "#5f3d2a", y: STAR } as Pal,
};
/** 옷을 갈아입어도 어깨로 내려온 머리카락은 보이게 */
const HAIR = ["#2e272b", "#2a2224"];

type Suit = { top: string[]; more: string; end: string[]; pal: Pal };
/** 옷이 시작하는 줄 (얼굴 바로 아래) */
const neckOf = (s: DotSkin) => s.mouth[1] + 2;
/** 캐릭터 키에 맞춘 특별한 날 옷 */
function suitRows(suit: Suit, s: DotSkin, frame: number) {
  const space = s.frames[frame].length - neckOf(s) - suit.top.length - suit.end.length;
  // 키가 작은 그림이면 종아리 줄을 빼서 맞춰요
  const end = space < 0 ? [suit.end[0], ...suit.end.slice(1 - space)] : suit.end;
  const rows = [...suit.top, ...Array<string>(Math.max(0, space)).fill(suit.more), ...end];
  // 걸을 때는 한쪽 발(치마는 끝자락)이 들려요
  if (frame) {
    const last = rows.length - 1;
    rows[last] = [...rows[last]].map((ch, i) => (frame === 1 ? i < 7 : i > 8) ? "." : ch).join("");
  }
  return rows;
}

/** 얼굴과 머리는 그대로 두고 한복으로 갈아입힌 그림. canvas가 아닌 곳(새해 편지)에서 써요. */
export function hanbokArt(s: DotSkin, frame: number): Art {
  const suit = s.key.startsWith("tae") ? BAJI : CHIMA;
  const neck = neckOf(s);
  const left = s.w / 2 - 8;
  // 옷과 캐릭터가 같은 글자를 다른 색으로 쓰니까, 옷 글자는 겹치지 않는 글자로 바꿔요
  const own = (ch: string) => String.fromCharCode(0xe000 + ch.charCodeAt(0));
  const cloth = suitRows(suit, s, frame);
  const rows = s.frames[frame].map((r, y) =>
    y < neck
      ? r
      : [...r].map((ch, x) => {
          if (HAIR.includes(s.pal[ch])) return ch;
          const c = cloth[y - neck]?.[x - left] ?? ".";
          return c === "." ? "." : own(c);
        }).join(""),
  );
  return { rows, pal: { ...s.pal, ...Object.fromEntries(Object.entries(suit.pal).map(([ch, color]) => [own(ch), color])) } };
}

/** 어느 칸이든 같은 자리에 같은 값이 나오는 난수 (0~1) */
const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const SKY: Record<Scene, string[]> = {
  spring: ["#cfe9fb", "#dceffa", "#f0eef6", "#fde7ee"],
  summer: ["#7fcdf5", "#97d8f7", "#b2e3f8", "#d2f0fa"],
  autumn: ["#ffd9a8", "#ffe3bb", "#ffecd0", "#fff3e2"],
  winter: ["#b9cdea", "#c8d8ef", "#d8e4f4", "#e9f0f9"],
  christmas: ["#8fa9d8", "#a9bfe4", "#c5d5ee", "#e2ebf7"],
  newyear: ["#f7b7a3", "#fcc9a2", "#ffdca8", "#ffeec4"],
  seollal: ["#a9d2ef", "#bfdff3", "#d6ebf6", "#ecf5f9"],
  chuseok: ["#4b4a86", "#6d5f9c", "#a67ba6", "#e3a49b"],
  valentine: ["#ffc2d1", "#ffd0db", "#ffdfe6", "#ffeef1"],
  yearend: ["#1d2150", "#2c2f6b", "#474388", "#7a5d9c"],
  easter: ["#cfe9fb", "#e2f0f8", "#fbf3dc", "#fff0d6"],
  halloween: ["#2f2350", "#4a2f6b", "#7d4377", "#d9774e"],
  harvest: ["#ffd9a8", "#ffe3bb", "#ffecd0", "#fff3e2"],
  birthday: ["#ffd9e4", "#ffe4e4", "#ffeedd", "#fff6e6"],
  party: ["#cfe0fb", "#dfe4fb", "#f1e4f7", "#ffe6ee"],
  white: ["#c9e9f2", "#d9f0f4", "#eaf6f5", "#fdf3ee"],
};

/** 크리스마스트리 자리. 전구는 반짝여야 해서 풍경 위에 따로 그려요. */
const xmasTree = (W: number) => ({ x: W - 14, y: STAGE_H - 34 });
const BULBS = [[0, 4], [-2, 6], [3, 7], [-3, 11], [1, 12], [4, 13], [-6, 14], [-4, 18], [0, 19], [4, 19], [-7, 21], [7, 21]];
const BULB_COLORS = ["#ff5f6d", "#ffd84f", "#7fe0ff", "#ffffff"];
/** 불꽃: 가로 자리(비율), 높이, 색 */
const BURSTS = [[0.24, 13, "#ff8fab"], [0.72, 11, "#ffd84f"], [0.48, 17, "#8fd8ff"]] as const;

const scenes = new Map<string, HTMLCanvasElement>();
/**
 * 휴대폰은 앱을 내려 둔 사이 그려 둔 canvas를 비워 버릴 때가 있어요. 풍경은 빈틈없이 칠하니까, 한 칸이라도 투명하면 지워진 거예요.
 * 그대로 쓰면 앞 장면이 안 덮여서 캐릭터와 눈이 지나간 자국이 쌓여요.
 */
const intact = (cv: HTMLCanvasElement) => cv.getContext("2d")!.getImageData(0, 0, 1, 1).data[3] === 255;
/** 움직이지 않는 풍경은 한 번만 그려 두고 다시 써요 (지워졌으면 새로 그려요) */
function scene(season: Scene, W: number, dark: boolean) {
  const key = `${season},${W},${dark}`;
  const saved = scenes.get(key);
  if (saved && intact(saved)) return saved;
  const H = STAGE_H;
  const h = H - 10; // 땅이 시작하는 높이
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  // 그래픽 메모리 대신 일반 메모리에 둬서 덜 지워지고, 매번 확인해도 느려지지 않게 해요
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  const R = (x: number, y: number, w: number, hh: number, f: string) => {
    c.fillStyle = f;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh));
  };
  const blob = (x: number, y: number, a: number, b: number, f: string) => {
    for (let j = -b; j <= b; j++) {
      const w = Math.round(a * Math.sqrt(1 - (j / (b + 0.5)) ** 2));
      R(x - w, y + j, w * 2 + 1, 1, f);
    }
  };
  const hill = (cx: number, top: number, wide: number, f: string) => {
    for (let x = 0; x < W; x++) {
      const y = Math.round(top + ((x - cx) / wide) ** 2 * 12);
      R(x, y, 1, H - y, f);
    }
  };
  const cloud = (x: number, y: number, f = "#ffffff") => {
    R(x + 2, y, 5, 1, f);
    R(x, y + 1, 11, 2, f);
    R(x + 6, y - 1, 3, 1, f);
  };

  SKY[season].forEach((f, i) => R(0, Math.floor((h * i) / 4), W, Math.ceil(h / 4) + 1, f));

  if (season === "spring") {
    cloud(W * 0.42, 8);
    hill(W * 0.2, h - 9, W * 0.35, "#cfe6b8");
    hill(W * 0.85, h - 6, W * 0.3, "#b9dba0");
    R(0, h, W, 10, "#9ccc83");
    R(0, h, W, 1, "#b4dc9b");
    // 벚나무
    const tx = W - 9;
    R(tx, 16, 3, h - 15, "#8a6250");
    R(tx, 16, 1, h - 15, "#a67a66");
    R(tx - 6, 20, 7, 1, "#8a6250");
    blob(tx + 1, 11, 11, 7, "#f7a9c1");
    blob(tx - 9, 16, 6, 4, "#f7a9c1");
    blob(tx - 1, 9, 8, 5, "#ffc6d6");
    blob(tx - 10, 15, 4, 2, "#ffc6d6");
    blob(tx - 3, 7, 4, 2, "#ffe1ea");
    for (let i = 0; i < W / 7; i++) {
      const x = Math.floor(rnd(i) * W);
      const y = h + 2 + Math.floor(rnd(i + 50) * 7);
      R(x, y, 1, 1, i % 3 ? "#ffffff" : "#ffd25e");
      if (i % 3) R(x - 1, y, 1, 1, "#ffc6d6");
    }
  } else if (season === "summer") {
    blob(W * 0.17, 9, 5, 5, "#fff3a8");
    blob(W * 0.17, 9, 4, 4, "#ffd84f");
    cloud(W * 0.6, 7);
    cloud(W * 0.35, 14);
    R(0, h - 14, W, 16, "#3fa9dc");
    R(0, h - 14, W, 1, "#bfeafa");
    R(0, h - 7, W, 8, "#5cc0e6");
    // 돛단배
    const bx = Math.floor(W * 0.72);
    R(bx, h - 24, 1, 9, "#7a5a4a");
    for (let i = 0; i < 7; i++) R(bx + 1, h - 23 + i, i + 1, 1, "#ffffff");
    for (let i = 0; i < 5; i++) R(bx - 1 - i, h - 21 + i, i + 1, 1, "#ff8fa6");
    R(bx - 6, h - 15, 14, 1, "#e0566f");
    R(bx - 5, h - 14, 12, 1, "#e0566f");
    // 모래사장과 불가사리
    R(0, h, W, 10, "#f8dfa6");
    for (let x = 0; x < W; x++) R(x, h - 1 + Math.round(Math.sin(x / 5)), 1, 1, "#ffffff");
    for (let i = 0; i < W / 5; i++) R(rnd(i) * W, h + 3 + rnd(i + 9) * 6, 1, 1, "#e6c583");
    R(6, h + 6, 3, 1, "#ff9a8a");
    R(7, h + 5, 1, 3, "#ff9a8a");
  } else if (season === "autumn") {
    cloud(W * 0.45, 8, "#fffaf0");
    hill(W * 0.75, h - 10, W * 0.35, "#f0b878");
    hill(W * 0.2, h - 5, W * 0.3, "#e39b5c");
    R(0, h, W, 10, "#d08a4e");
    R(0, h, W, 1, "#e3a566");
    const tree = (x: number, y: number, k: number, [a, b, d]: string[]) => {
      R(x, y, 3, h - y + 1, "#7a5140");
      R(x, y, 1, h - y + 1, "#96685a");
      blob(x + 1, y - 3, Math.floor(8 * k), Math.floor(6 * k), a);
      blob(x - 1, y - 5, Math.floor(5 * k), Math.floor(3 * k), b);
      blob(x - 2, y - 6, 2, 1, d);
    };
    tree(W - 9, 20, 1.25, ["#d9622f", "#ee8440", "#ffb25e"]);
    tree(5, 27, 0.85, ["#d99a26", "#f0b93e", "#ffd978"]);
    for (let i = 0; i < W / 3; i++) R(rnd(i) * W, h + 1 + rnd(i + 20) * 8, 2, 1, ["#ee8440", "#ffcf5c", "#b5502a"][i % 3]);
  } else if (season === "newyear") {
    // 바다 위로 떠오르는 첫 해
    blob(W * 0.5, h - 13, 13, 13, "#ffd98f");
    blob(W * 0.5, h - 13, 10, 10, "#ffb45e");
    blob(W * 0.5, h - 13, 8, 8, "#ff8a4c");
    cloud(W * 0.1, 12, "#fff3e4");
    cloud(W * 0.76, 8, "#fff3e4");
    R(0, h - 12, W, 13, "#6f9fcf");
    R(0, h - 12, W, 1, "#ffe6b8");
    for (let i = 0; i < 6; i++) R(W * 0.5 - 7 + i, h - 11 + i * 2, 15 - i * 2, 1, "#ffc98a");
    R(0, h, W, 10, "#ffffff");
    R(0, h - 1, W, 1, "#d9ecf8");
    R(0, h + 4, W, 6, "#eef4fb");
  } else if (season === "yearend") {
    // 불 켜진 도시. 불꽃은 weather에서 터져요
    for (let i = 0, x = 0; x < W; i++) {
      const w = 6 + Math.floor(rnd(i + 5) * 6);
      const tall = 9 + Math.floor(rnd(i + 40) * 13);
      R(x, h - tall, w - 1, tall, i % 2 ? "#2a2650" : "#332e5e");
      for (let a = x + 1; a < x + w - 2; a += 2) for (let b = h - tall + 2; b < h - 2; b += 3) if (rnd(a * 7 + b) > 0.45) R(a, b, 1, 1, "#ffd98a");
      x += w;
    }
    R(0, h, W, 10, "#eef2fb");
    R(0, h + 4, W, 6, "#d9e0f0");
  } else if (season === "easter" || season === "harvest") {
    const spring = season === "easter";
    cloud(W * 0.1, 9, spring ? "#ffffff" : "#fffaf0");
    cloud(W * 0.5, 6, spring ? "#ffffff" : "#fffaf0");
    hill(W * 0.2, h - 7, W * 0.35, spring ? "#cfe6b8" : "#efc27c");
    hill(W * 0.85, h - 10, W * 0.35, spring ? "#b9dba0" : "#e3a95e");
    // 언덕 위 작은 교회
    const x = W - 21;
    const y = h - 9;
    R(x + 4, y - 9, 11, 10, "#fffaf2");
    for (let j = 0; j < 5; j++) R(x + 8 - j, y - 13 + j, 3 + j * 2, 1, "#c96a5a");
    R(x, y - 13, 5, 14, "#fff6ea");
    for (let j = 0; j < 4; j++) R(x + 2 - Math.floor(j / 1.6), y - 17 + j, 1 + Math.floor(j / 1.6) * 2, 1, "#b95a4c");
    R(x + 2, y - 23, 1, 6, "#8a6250");
    R(x + 1, y - 21, 3, 1, "#8a6250");
    R(x + 2, y - 10, 1, 3, "#8fc3e0");
    R(x + 8, y - 4, 3, 5, "#a5694c");
    R(x + 12, y - 6, 1, 3, "#8fc3e0");
    R(0, h, W, 10, spring ? "#9ccc83" : "#d9a04e");
    R(0, h, W, 1, spring ? "#b4dc9b" : "#f0c272");
    if (spring) {
      for (let i = 0; i < W / 7; i++) R(rnd(i) * W, h + 3 + rnd(i + 50) * 6, 1, 1, i % 2 ? "#ffffff" : "#ffd25e");
      const egg = (ex: number, a: string, b: string) => {
        R(ex + 1, h - 4, 2, 1, a);
        R(ex, h - 3, 4, 4, a);
        R(ex, h - 2, 4, 1, b);
        R(ex + 1, h + 1, 2, 1, a);
      };
      egg(4, "#ffb3cb", "#ffffff");
      egg(9, "#9fd8f2", "#fff3a8");
      egg(Math.floor(W * 0.5), "#ffe08a", "#ff9fb8");
      egg(W - 8, "#c9b3ee", "#ffffff");
    } else {
      // 익은 벼와 호박, 과일 상자
      for (let i = 0; i < 9; i++) {
        const sx = 2 + i * 2;
        R(sx, h - 6 - (i % 3), 1, 8, "#d9a040");
        R(sx, h - 8 - (i % 3), 2, 3, "#f7cf62");
      }
      const gx = Math.floor(W * 0.46);
      blob(gx, h - 1, 4, 2, "#ef8a36");
      R(gx, h - 4, 1, 1, "#6a9a4a");
      R(gx - 1, h - 3, 1, 5, "#d06f22");
      R(gx + 2, h - 3, 1, 5, "#d06f22");
      R(W - 11, h - 2, 9, 4, "#a5694c");
      R(W - 11, h, 9, 1, "#c98f62");
      ["#e0503f", "#a8cf6a", "#e0503f", "#f7b63a"].forEach((f, i) => R(W - 10 + i * 2, h - 4, 2, 2, f));
    }
  } else if (season === "halloween") {
    blob(W * 0.3, 12, 9, 9, "#ffd98a");
    blob(W * 0.3 - 2, 10, 4, 4, "#ffeab8");
    const bat = (x: number, y: number) => {
      R(x, y, 2, 1, "#1d1430");
      R(x + 2, y + 1, 3, 1, "#1d1430");
      R(x + 5, y, 2, 1, "#1d1430");
    };
    bat(W * 0.52, 6);
    bat(W * 0.32, 13);
    bat(W * 0.62, 14);
    hill(W * 0.2, h - 7, W * 0.35, "#4d3560");
    hill(W * 0.85, h - 9, W * 0.35, "#3f2b54");
    // 잎이 진 나무
    const tx = W - 10;
    R(tx, 14, 3, h - 13, "#241833");
    for (let i = 0; i < 7; i++) {
      R(tx - 1 - i, 21 - i, 2, 1, "#241833");
      R(tx + 3 + i, 18 - i, 2, 1, "#241833");
    }
    R(tx - 5, 27, 5, 1, "#241833");
    R(tx - 6, 25, 1, 2, "#241833");
    R(0, h, W, 10, "#5a3d4e");
    R(0, h, W, 1, "#775160");
    const jack = (x: number, k: number) => {
      blob(x, h - k, k + 1, k, "#f58a2c");
      R(x, h - 2 * k - 2, 1, 2, "#6a9a4a");
      R(x - 2, h - k - 1, 1, 1, "#fff0a0");
      R(x + 2, h - k - 1, 1, 1, "#fff0a0");
      R(x - 1, h - k + 1, 3, 1, "#fff0a0");
    };
    jack(8, 3);
    jack(16, 2);
    jack(W - 17, 3);
  } else if (season === "birthday" || season === "party") {
    // 가랜드
    const flags = ["#ff8fab", "#ffd25e", "#8fd0f0", "#a5dcb5"];
    for (let x = 0; x < W; x++) {
      const y = 2 + Math.round(Math.sin(((x % 26) / 26) * Math.PI) * 4);
      R(x, y, 1, 1, "#c99aa8");
      if (x % 6 === 2) {
        const f = flags[Math.floor(x / 6) % 4];
        R(x - 1, y + 1, 4, 1, f);
        R(x, y + 2, 2, 1, f);
        R(x, y + 3, 1, 1, f);
      }
    }
    const balloon = (x: number, y: number, f: string) => {
      R(x, y + 5, 1, h - y - 5, "#c9a9b4");
      blob(x, y, 4, 4, f);
      R(x, y + 5, 1, 1, f);
      R(x - 2, y - 2, 1, 2, "#ffffff");
    };
    balloon(6, 21, "#ff8fab");
    balloon(13, 16, "#ffd25e");
    if (season === "party") {
      balloon(W - 8, 17, "#ff8fab");
      balloon(W - 15, 22, "#b79cf0");
    } else balloon(W - 5, 15, "#8fd0f0");
    R(0, h, W, 10, season === "birthday" ? "#f6c39a" : "#f3b6cc");
    R(0, h, W, 1, "#ffffff");
    for (let i = 0; i < W / 5; i++) R(rnd(i) * W, h + 2 + rnd(i + 50) * 7, 1, 1, flags[i % 4]);
    if (season === "birthday") {
      // 2단 케이크
      const kx = W - 26;
      R(kx - 1, h, 19, 1, "#d9e4ee");
      R(kx, h - 7, 17, 7, "#b9765a");
      R(kx, h - 7, 17, 2, "#ff9fb8");
      for (let i = 0; i < 6; i++) R(kx + 1 + i * 3, h - 5, 1, 1, "#ff9fb8");
      R(kx + 3, h - 13, 11, 6, "#b9765a");
      R(kx + 3, h - 13, 11, 2, "#ff9fb8");
      for (let i = 0; i < 4; i++) R(kx + 4 + i * 3, h - 11, 1, 1, "#ff9fb8");
      for (let i = 0; i < 3; i++) R(kx + 5 + i * 3, h - 17, 1, 4, ["#8fd0f0", "#ffd25e", "#a5dcb5"][i]);
    }
  } else if (season === "valentine" || season === "white") {
    const pink = season === "valentine";
    cloud(W * 0.12, 9);
    cloud(W * 0.62, 6);
    hill(W * 0.2, h - 9, W * 0.35, pink ? "#ffb3c6" : "#cfe9dc");
    hill(W * 0.85, h - 6, W * 0.3, pink ? "#ff9fb8" : "#b9dfcd");
    R(0, h, W, 10, pink ? "#f98ba8" : "#a5d6bf");
    R(0, h, W, 1, pink ? "#ffc6d6" : "#d3efe2");
    // 하트 나무 / 막대사탕 나무
    const tree = (x: number, y: number, k: number) => {
      if (pink) {
        R(x, y, 2, h - y + 1, "#a5566a");
        const r = Math.round(3 * k);
        for (const s of [-1, 1]) blob(x + (s > 0 ? 1 : 0) + s * r, y - r, r, r, "#e94b73");
        for (let j = 0; j <= r * 2; j++) R(x - r * 2 + j, y - r + 1 + j, (r * 2 - j) * 2 + 2, 1, "#e94b73");
        R(x - r - 1, y - r * 2 + 1, 2, 2, "#ffb3c6");
      } else {
        R(x, y, 2, h - y + 1, "#ffffff");
        blob(x + 1, y - 4, 6 * k, 6 * k, "#ff9fc0");
        blob(x + 1, y - 4, 4 * k, 4 * k, "#ffffff");
        blob(x + 1, y - 4, 2 * k, 2 * k, "#ff9fc0");
      }
    };
    tree(W - 11, h - 18, 1.4);
    tree(8, h - 11, 0.9);
    for (let i = 0; i < W / 7; i++) R(rnd(i) * W, h + 2 + rnd(i + 50) * 7, 1, 1, i % 2 ? "#ffffff" : pink ? "#ffd9e2" : "#ffd25e");
  } else if (season === "seollal" || season === "chuseok") {
    const snowy = season === "seollal";
    if (snowy) cloud(W * 0.12, 8);
    else {
      blob(W * 0.26, 13, 11, 11, "#8d7fb0");
      blob(W * 0.26, 13, 9, 9, "#ffe9a3");
      blob(W * 0.26 - 2, 11, 5, 5, "#fff5cf");
      R(W * 0.26 + 3, 16, 3, 2, "#f3d483");
    }
    hill(W * 0.2, h - 8, W * 0.35, snowy ? "#dfeaf3" : "#7d6590");
    hill(W * 0.9, h - 11, W * 0.35, snowy ? "#eef4f9" : "#6a5784");
    R(0, h, W, 10, snowy ? "#ffffff" : "#b98a5a");
    R(0, h, W, 1, snowy ? "#ffffff" : "#d3a670");
    if (snowy) R(0, h + 4, W, 6, "#eef4fb");
    // 기와집
    const half = 15;
    const cx = W - 17;
    R(cx - 11, h - 11, 23, 12, "#f6ead4");
    for (const x of [-11, -4, 4, 11]) R(cx + x, h - 11, 1, 12, "#7a5140");
    R(cx - 3, h - 8, 7, 8, "#fffaf0");
    for (const x of [-1, 1, 3]) R(cx + x - 0, h - 8, 1, 8, "#b98a5a");
    R(cx - 3, h - 5, 7, 1, "#b98a5a");
    R(cx - 13, h - 1, 27, 2, "#a9a2a0");
    for (let j = 0; j < 7; j++) R(cx - half + 6 - j, h - 18 + j, (half - 6 + j) * 2 + 1, 1, j % 2 ? "#4b4a58" : "#5d5c6c");
    // 살짝 들린 처마
    for (const s of [-1, 1]) {
      R(cx + s * (half + 1), h - 13, 1, 2, "#4b4a58");
      R(cx + s * (half + 2), h - 14, 1, 2, "#4b4a58");
    }
    R(cx - 10, h - 19, 21, 1, snowy ? "#ffffff" : "#6f6e80");
    if (snowy) for (let j = 0; j < 4; j++) R(cx - half + 6 - j, h - 18 + j, (half - 6 + j) * 2 + 1 - (j > 1 ? j * 4 : 0), 1, "#ffffff");
    if (!snowy) {
      // 억새와 송편 한 접시
      for (let i = 0; i < 5; i++) {
        R(3 + i * 3, h - 6 - (i % 3) * 2, 1, 8 + (i % 3) * 2, "#d9b16e");
        R(3 + i * 3, h - 9 - (i % 3) * 2, 2, 4, "#f7e6c0");
      }
      const px0 = Math.floor(W * 0.46);
      R(px0, h + 1, 13, 1, "#8a5a3c");
      R(px0 + 2, h + 2, 2, 2, "#8a5a3c");
      R(px0 + 9, h + 2, 2, 2, "#8a5a3c");
      ["#ffffff", "#a9cf8f", "#f7b3c4"].forEach((f, i) => {
        R(px0 + 1 + i * 4, h - 1, 3, 2, f);
        R(px0 + 1 + i * 4, h - 2, 2, 1, f);
      });
      R(px0 + 4, h - 3, 3, 1, "#a9cf8f");
      R(px0 + 7, h - 3, 3, 1, "#ffffff");
    }
  } else {
    const xmas = season === "christmas";
    hill(W * 0.25, h - 12, W * 0.35, "#dbe6f4");
    hill(W * 0.8, h - 8, W * 0.3, "#eaf1fa");
    const fir = (x: number, y: number, n: number) => {
      R(x, h - 3, 2, 4, "#7a5a4e");
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < n; i++) {
          const w = i + 1 + k;
          R(x + 1 - w, y + k * (n - 1) + i, w * 2, 1, i < 2 ? "#ffffff" : "#5b9484");
        }
    };
    if (xmas) fir(xmasTree(W).x, xmasTree(W).y, 8);
    else fir(W - 10, h - 20, 6);
    fir(7, h - 14, 4);
    R(0, h, W, 10, "#ffffff");
    R(0, h + 4, W, 6, "#eef4fb");
    // 눈사람
    const sx = Math.floor(W * (xmas ? 0.45 : 0.64));
    blob(sx, h - 3, 4, 4, "#ffffff");
    blob(sx, h - 9, 3, 3, "#ffffff");
    R(sx - 3, h - 6, 7, 1, "#e0566f");
    R(sx + 2, h - 6, 1, 4, "#e0566f");
    R(sx - 1, h - 10, 1, 1, INK);
    R(sx + 1, h - 10, 1, 1, INK);
    R(sx, h - 9, 2, 1, "#f39a4a");
    R(sx - 2, h - 13, 5, 1, "#4b3f43");
    R(sx - 1, h - 15, 3, 2, "#4b3f43");
    if (xmas) {
      const gift = (x: number, w: number, hh: number, box: string, tie: string) => {
        R(x, h + 1 - hh, w, hh, box);
        R(x + Math.floor(w / 2), h + 1 - hh, 1, hh, tie);
        R(x + Math.floor(w / 2) - 1, h - hh, 3, 1, tie);
      };
      gift(W - 25, 7, 5, "#e0566f", "#fff3c4");
      gift(W - 7, 5, 4, "#5a8fd0", "#ffffff");
    }
  }
  // 다크 모드는 별이 뜬 밤 풍경
  // 이미 밤이거나 해가 뜨는 풍경은 조금만 어둡게 해요
  const night = season === "yearend" || season === "halloween" || season === "chuseok" || season === "newyear";
  if (dark && night) R(0, 0, W, H, "rgba(24,14,48,.25)");
  else if (dark) {
    R(0, 0, W, H, "rgba(24,14,48,.5)");
    for (let i = 0; i < W / 6; i++) R(rnd(i + 3) * W, rnd(i + 80) * 16, 1, 1, "#fff3c4");
  }
  if (scenes.size > 30) scenes.clear(); // 창 크기를 계속 바꿔도 쌓이지 않게
  scenes.set(key, cv);
  return cv;
}

/** 눈, 꽃잎, 낙엽, 물결 */
function weather(c: Ctx, season: Scene, W: number, t: number, px: number) {
  const H = STAGE_H;
  const T = t / 1000;
  const F = (x: number, y: number, w: number, h: number, f: string) => {
    c.fillStyle = f;
    c.fillRect(Math.round(x) * px, Math.round(y) * px, w * px, h * px);
  };
  if (season === "summer") {
    for (let i = 0; i < W / 6; i++) F(rnd(i) * W + Math.sin(T + i) * 2, H - 22 + ((i * 5) % 12), 3 + (i % 3), 1, "rgba(255,255,255,.6)");
    return;
  }
  if (season === "birthday") {
    // 흔들리는 촛불
    for (let i = 0; i < 3; i++) F(W - 26 + 5 + i * 3, H - 29 - (Math.floor(T * 5 + i) % 2), 1, 2, i % 2 ? "#ff9a3d" : "#ffc94a");
  }
  if (season === "birthday" || season === "party") {
    // 꽃가루
    for (let i = 0; i < W / 6; i++)
      F((rnd(i + 31) * W + Math.sin(T + i) * 3 + W) % W, (rnd(i + 7) * H + T * (5 + rnd(i) * 4)) % H, i % 2 ? 1 : 2, i % 2 ? 2 : 1, ["#ff6f94", "#ffc94a", "#6cc4ee", "#8fd0a0"][i % 4]);
    return;
  }
  if (season === "halloween") {
    if (Math.sin(T * 3) > -0.6) for (const x of [6, 10]) F(x, H - 14, 1, 1, "#ffffff");
    return;
  }
  if (season === "yearend" || season === "newyear") {
    if (season === "yearend")
      BURSTS.forEach(([x, y, color], k) => {
        const age = (T / 2.4 + k / 3) % 1;
        const r = Math.min(1, age * 2.2) * 9;
        if (age > 0.85) return;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const drop = age * age * 5;
          if (age < 0.6 || i % 2) F(x * W + Math.cos(a) * r, y + Math.sin(a) * r + drop, 1, 1, color);
          if (age < 0.5) F(x * W + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55 + drop, 1, 1, "#fff3c4");
        }
      });
    // 물결에 비친 빛
    else for (let i = 0; i < W / 6; i++) F(rnd(i) * W + Math.sin(T + i) * 2, H - 20 + ((i * 3) % 8), 2 + (i % 3), 1, "rgba(255,255,255,.6)");
    return;
  }
  if (season === "christmas") {
    const { x, y } = xmasTree(W);
    BULBS.forEach(([dx, dy], i) => (Math.floor(T * 1.6) + i) % 3 && F(x + dx, y + dy, 1, 1, BULB_COLORS[i % 4]));
    F(x, y - 3, 2, 4, STAR);
    F(x - 1, y - 2, 4, 1, STAR);
  }
  if (season === "valentine" || season === "white") {
    // 하트가 천천히 떠올라요
    const colors = season === "valentine" ? ["#f0638a", "#ffffff"] : ["#ffffff", "#ffb3cb"];
    for (let i = 0; i < W / 9; i++) {
      const y = H - 8 - ((rnd(i + 7) * H + T * (4 + rnd(i) * 3)) % H);
      const x = rnd(i + 31) * W + Math.sin(T * 0.8 + i) * 3;
      const f = colors[i % 2];
      F(x - 1, y, 1, 1, f);
      F(x + 1, y, 1, 1, f);
      F(x - 1, y + 1, 3, 1, f);
      F(x, y + 2, 1, 1, f);
    }
    return;
  }
  if (season === "chuseok") {
    // 반딧불
    for (let i = 0; i < W / 9; i++)
      if (Math.sin(T * 1.7 + i * 2) > -0.2) F(rnd(i) * W + Math.sin(T * 0.5 + i) * 4, 18 + rnd(i + 9) * 22 + Math.sin(T * 0.7 + i * 3) * 2, 1, 1, "#fff0a0");
    return;
  }
  const snow = season === "seollal" || season === "winter" || season === "christmas";
  const n = Math.round(W / (snow ? 3.2 : 7));
  for (let i = 0; i < n; i++) {
    const y = (rnd(i + 7) * H + T * (5 + rnd(i) * (snow ? 5 : 4))) % H;
    const x = (rnd(i + 31) * W + Math.sin(T * (0.6 + rnd(i)) + i) * 4 + (snow ? 0 : T * 2.5)) % W;
    if (snow) F(x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2, "#ffffff");
    else {
      const flip = Math.sin(T * 2 + i) > 0;
      F(x, y, flip ? 2 : 1, flip ? 1 : 2, season === "spring" || season === "easter" ? ["#ff9fbe", "#ffd0de"][i % 2] : ["#e0632e", "#f2a53a", "#c4472a"][i % 3]);
    }
  }
}

export function drawScene(c: Ctx, season: Scene, cols: number, px: number, t: number, dark: boolean) {
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, cols * px, STAGE_H * px);
  c.drawImage(scene(season, cols, dark), 0, 0, cols * px, STAGE_H * px);
  weather(c, season, cols, t, px);
}

export type DotPose = {
  skin: DotSkin;
  prop: string;
  glasses: boolean;
  wear?: Wear;
  hold?: Hold;
  look: DotLook;
  x: number;
  t: number;
  frame: number;
  dir: 1 | -1;
  /** 폴짝 뛴 높이. 음수면 절하느라 몸을 낮춘 만큼이에요. */
  lift: number;
  /** 머리가 기운 칸 수 */
  tilt: number;
  /** 톡 눌러서 인사하는 중 */
  tap: boolean;
  cols: number;
  rows: number;
  px: number;
  dark: boolean;
  shadow: boolean;
};

/** 캐릭터를 그리고, 머리 가운데가 몇 번째 칸인지 돌려줘요 */
export function drawDot(c: Ctx, o: DotPose) {
  const { skin: s, look, cols, rows: H, px, t } = o;
  const cells = new Map<number, string>();
  const put: Put = (x, y, color) => {
    if (y >= 0 && y < (o.lift < 0 ? H - 1 : H) && x >= 0 && x < cols) cells.set(y * 1000 + x, color);
  };
  const oy = H - 1 - s.frames[0].length - o.lift;
  const ox = Math.round(o.x);
  const P: Put = (x, y, color) => put(ox + (o.dir < 0 ? s.w - 1 - x : x) + (y < 13 ? o.tilt : 0), oy + y, color);
  const art = (a: Art, x: number, y: number, to: Put = put) =>
    a.rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && to(x + i, y + j, a.pal[ch])));
  // 밝은 배경에서도 보이게 테두리를 두른 그림
  const outlined = (a: Art, x: number, y: number, to: Put = put) => {
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) art(a, x + i, y + j, (cx, cy) => to(cx, cy, INK));
    art(a, x, y, to);
  };

  // 안경을 벗었으면 그림의 안경테를 살색으로 그려요
  const pal = s.glass && !o.glasses ? { ...s.pal, [s.glass]: s.skin } : s.pal;
  const body = s.frames[o.frame];
  // 엽이의 옷은 모두 tae로 시작해요
  const boy = s.key.startsWith("tae");
  const suit = o.wear === "hanbok" ? (boy ? BAJI : CHIMA) : o.wear === "xmas" ? (boy ? RUDOLPH : SANTA) : null;
  if (suit) {
    const neck = neckOf(s);
    const rows = suitRows(suit, s, o.frame);
    art({ rows: body.slice(0, neck), pal }, 0, 0, P);
    art({ rows, pal: suit.pal }, s.w / 2 - 8, neck, P);
    if (suit !== SANTA)
      body.slice(neck).forEach((r, j) => [...r].forEach((ch, i) => HAIR.includes(s.pal[ch]) && P(i, neck + j, s.pal[ch])));
  } else art({ rows: body, pal }, 0, 0, P);

  // 그림에 없던 안경. 눈과 입은 이 위에 그려요.
  if (o.glasses && !s.glass) {
    const [l, r] = s.eyes;
    for (const x of s.eyes) {
      for (const i of [-1, 0, 1]) for (const y of [-1, 2]) P(x + i, s.ey + y, FRAME);
      for (const i of [-2, 2]) for (const y of [0, 1]) P(x + i, s.ey + y, FRAME);
    }
    for (let x = l + 3; x < r - 2; x++) P(x, s.ey, FRAME);
  }

  // 표정
  const eyeName = o.tap ? "happy" : look.eye;
  const mouth = o.tap ? "open" : look.mouth;
  const canBlink = eyeName === "open" || eyeName === "big" || eyeName === "sad";
  const eye = eyeName === "dizzy" ? (Math.floor(t / 350) % 2 ? "dizzy1" : "dizzy0") : canBlink && t % 3300 < 140 ? "blink" : eyeName;
  s.eyes.forEach((ex, k) =>
    EYES[eye].forEach((r, j) =>
      [0, 1, 2].forEach((i) => {
        const ch = r[k ? 2 - i : i];
        P(ex - 1 + i, s.ey + j, ch === "e" ? INK : ch === "r" ? "#d9536a" : s.skin);
      }),
    ),
  );
  const [mx, my] = s.mouth;
  P(mx, my, s.skin);
  P(mx + 1, my, s.skin);
  for (const [x, y] of MOUTHS[mouth]) P(mx + x, my + y, mouth === "open" || mouth === "o" ? "#b8434f" : "#c4606a");

  const fx = o.tap ? "heart" : look.fx;
  const mid = s.w / 2;
  const sec = t / 1000;
  if (fx === "sick") {
    for (let x = -3; x < 3; x++) for (let y = 0; y < 2; y++) P(mid + x, s.brow + y, x === -3 || x === 2 ? "#dff2ff" : "#9fd6f7");
    s.cheek.forEach((x, k) => {
      P(x, my, "#f27d86");
      P(x + (k ? -1 : 1), my, "#f27d86");
    });
  }
  if (fx === "heart") s.cheek.forEach((x, k) => P(x + (k ? -1 : 1), my, "#f7a8a8"));
  if (fx === "tear") {
    const d = Math.floor(sec * 3) % 4;
    for (const x of s.eyes) {
      P(x, s.ey + 2, TEAR);
      if (d) P(x, s.ey + 2 + d, TEAR);
    }
  }
  const hat = { hanbok: o.prop, cone: "cone", xmas: boy ? "antlers" : "santa", halloween: boy ? "pumpkin" : "ghost" };
  const head = HEAD[o.wear ? hat[o.wear] : o.prop];
  // 루돌프의 빨간 코
  if (o.wear === "xmas" && boy) for (const x of [0, 1]) for (const y of [-2, -1]) P(mx + x, my + y, y === -2 && !x ? "#ff9a9a" : "#e5263b");
  if (head) outlined(head, mid + head.x, s.top + head.y, P);
  if (o.hold) outlined(HOLD[o.hold], mid + HOLD[o.hold].x, HOLD[o.hold].y, P);
  if (o.tap && s.tap && !o.hold && !suit) art(s.tap, s.tap.x, s.tap.y, P);

  // 옆에 떠다니는 것
  const left = ox - 1;
  const right = ox + s.w;
  const up = Math.floor(sec * 4) % 6;
  if (fx === "heart") {
    art(FX.heart, right - 1, oy + 5 - up);
    if (up > 2) art(FX.heart, left - 5, oy + 12 - up);
  } else if (fx === "zzz") art(FX.zzz, right - 1, oy + 6 - up);
  else if (fx === "mad" && Math.floor(t / 300) % 2) art(FX.mad, right - 3, oy + 1);
  else if (fx === "sweat") art(FX.sweat, right - 1, oy + 4 + (Math.floor(sec * 2) % 4));
  else if (fx === "spark") {
    if (Math.floor(t / 250) % 2) art(FX.star, right - 1, oy + 4);
    else art(FX.star, left - 2, oy + 8);
  } else if (fx === "star") {
    for (const a of [0, 2.1, 4.2]) art(FX.star, Math.round(ox + mid - 1 + Math.cos(sec * 3 + a) * 9), Math.round(oy - 1 + Math.sin(sec * 3 + a) * 2));
  } else if (fx === "rice" && !o.hold) outlined(FX.rice, Math.floor(ox + mid - 2), oy + 15);
  else if (fx === "fire") art(FX.fire, right - 2, oy + 7 + (Math.floor(t / 200) % 2));

  if (o.shadow) {
    c.fillStyle = o.dark ? "rgba(0,0,0,.35)" : "rgba(80,50,60,.2)";
    c.fillRect((ox + 3) * px, (H - 1) * px, (s.w - 6) * px, px);
  }
  if (o.dark) {
    // 어두운 배경에 까만 테두리가 묻히지 않게 한 겹 둘러요
    c.fillStyle = "#8d727d";
    for (const k of cells.keys())
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = (k % 1000) + i;
        const y = Math.floor(k / 1000) + j;
        if (!cells.has(y * 1000 + x)) c.fillRect(x * px, y * px, px, px);
      }
  }
  for (const [k, color] of cells) {
    c.fillStyle = color;
    c.fillRect((k % 1000) * px, Math.floor(k / 1000) * px, px, px);
  }
  return ox + mid;
}

/** 지금 어두운 화면인지 (설정의 화면 모드) */
export function isDark() {
  const t = document.documentElement.dataset.theme;
  return t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
}
