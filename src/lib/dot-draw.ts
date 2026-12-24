import type { DotLook, DotSkin, Season } from "@/lib/dot";

/** 도트 친구와 계절 배경을 canvas에 그려요. 단위는 도트 칸이고, px는 한 칸의 크기예요. */

type Ctx = CanvasRenderingContext2D;
type Pal = Record<string, string>;
type Art = { rows: string[]; pal: Pal };
type Put = (x: number, y: number, color: string) => void;

export const STAGE_H = 52;
const INK = "#2b2124";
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

/** 어느 칸이든 같은 자리에 같은 값이 나오는 난수 (0~1) */
const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const SKY: Record<Season, string[]> = {
  spring: ["#cfe9fb", "#dceffa", "#f0eef6", "#fde7ee"],
  summer: ["#7fcdf5", "#97d8f7", "#b2e3f8", "#d2f0fa"],
  autumn: ["#ffd9a8", "#ffe3bb", "#ffecd0", "#fff3e2"],
  winter: ["#b9cdea", "#c8d8ef", "#d8e4f4", "#e9f0f9"],
};

const scenes = new Map<string, HTMLCanvasElement>();
/** 움직이지 않는 풍경은 한 번만 그려 두고 다시 써요 */
function scene(season: Season, W: number, dark: boolean) {
  const key = `${season},${W},${dark}`;
  const saved = scenes.get(key);
  if (saved) return saved;
  const H = STAGE_H;
  const h = H - 10; // 땅이 시작하는 높이
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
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
  } else {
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
    fir(W - 10, h - 20, 6);
    fir(7, h - 14, 4);
    R(0, h, W, 10, "#ffffff");
    R(0, h + 4, W, 6, "#eef4fb");
    // 눈사람
    const sx = Math.floor(W * 0.64);
    blob(sx, h - 3, 4, 4, "#ffffff");
    blob(sx, h - 9, 3, 3, "#ffffff");
    R(sx - 3, h - 6, 7, 1, "#e0566f");
    R(sx + 2, h - 6, 1, 4, "#e0566f");
    R(sx - 1, h - 10, 1, 1, INK);
    R(sx + 1, h - 10, 1, 1, INK);
    R(sx, h - 9, 2, 1, "#f39a4a");
    R(sx - 2, h - 13, 5, 1, "#4b3f43");
    R(sx - 1, h - 15, 3, 2, "#4b3f43");
  }
  // 다크 모드는 별이 뜬 밤 풍경
  if (dark) {
    R(0, 0, W, H, "rgba(24,14,48,.5)");
    for (let i = 0; i < W / 6; i++) R(rnd(i + 3) * W, rnd(i + 80) * 16, 1, 1, "#fff3c4");
  }
  if (scenes.size > 30) scenes.clear(); // 창 크기를 계속 바꿔도 쌓이지 않게
  scenes.set(key, cv);
  return cv;
}

/** 눈, 꽃잎, 낙엽, 물결 */
function weather(c: Ctx, season: Season, W: number, t: number, px: number) {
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
  const snow = season === "winter";
  const n = Math.round(W / (snow ? 3.2 : 7));
  for (let i = 0; i < n; i++) {
    const y = (rnd(i + 7) * H + T * (5 + rnd(i) * (snow ? 5 : 4))) % H;
    const x = (rnd(i + 31) * W + Math.sin(T * (0.6 + rnd(i)) + i) * 4 + (snow ? 0 : T * 2.5)) % W;
    if (snow) F(x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2, "#ffffff");
    else {
      const flip = Math.sin(T * 2 + i) > 0;
      F(x, y, flip ? 2 : 1, flip ? 1 : 2, season === "spring" ? ["#ff9fbe", "#ffd0de"][i % 2] : ["#e0632e", "#f2a53a", "#c4472a"][i % 3]);
    }
  }
}

export function drawScene(c: Ctx, season: Season, cols: number, px: number, t: number, dark: boolean) {
  c.imageSmoothingEnabled = false;
  c.drawImage(scene(season, cols, dark), 0, 0, cols * px, STAGE_H * px);
  weather(c, season, cols, t, px);
}

export type DotPose = {
  skin: DotSkin;
  prop: string;
  look: DotLook;
  x: number;
  t: number;
  frame: number;
  dir: 1 | -1;
  /** 폴짝 뛴 높이 */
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
    if (y >= 0 && y < H && x >= 0 && x < cols) cells.set(y * 1000 + x, color);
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

  art({ rows: s.frames[o.frame], pal: s.pal }, 0, 0, P);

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
  const head = HEAD[o.prop];
  if (head) outlined(head, mid + head.x, s.top + head.y, P);
  if (o.tap && s.tap) art(s.tap, s.tap.x, s.tap.y, P);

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
  } else if (fx === "rice") outlined(FX.rice, Math.floor(ox + mid - 2), oy + 15);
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
