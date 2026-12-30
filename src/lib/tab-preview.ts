/**
 * 옆으로 밀 때 따라 나올 옆 메뉴의 그림 (tab-swipe.tsx).
 * 본 화면은 떠날 때 베껴 두고, 아직 안 본 화면은 서버에서 한 번 받아 둬요.
 * 앱을 막 켰을 때도 바로 보이게, 받은 화면은 오프라인용 저장소(public/sw.js의 PAGES)에도 둬요. 로그아웃하면 거기서 지워져요.
 * 노트는 민감해서 메모리에만 두고 기기에 저장하지 않아요.
 */

const PAGES = "oneul-pages-v2"; // sw.js와 같은 이름이어야 해요
const NEVER_KEEP = ["/note"];

const SKIP = "script, style, template, link, meta";

/** 누르거나 읽을 수 없는 그림이라서, 진짜 화면과 겹치는 이름은 떼요 */
function clean(box: HTMLElement) {
  box.querySelectorAll(SKIP).forEach((el) => el.remove());
  box.querySelectorAll(":not(svg *)[id]").forEach((el) => el.removeAttribute("id"));
  box.querySelectorAll("[name]").forEach((el) => el.removeAttribute("name"));
  box.querySelectorAll("[autofocus]").forEach((el) => el.removeAttribute("autofocus"));
}

/** 지금 보이는 화면을 베껴요 */
export function copyScreen(main: HTMLElement): HTMLElement {
  const box = document.createElement("div");
  box.className = main.className;
  for (const from of main.children) {
    // 전에 본 화면은 숨은 채로 main 안에 남아 있어요
    if (from.matches(SKIP) || getComputedStyle(from).display === "none") continue;
    const to = from.cloneNode(true) as Element;
    // 베껴지지 않는 것: 캐릭터 그림, 적던 글
    const pick = (el: Element) => (el.matches("canvas, input, textarea") ? [el] : [...el.querySelectorAll("canvas, input, textarea")]);
    const copies = pick(to);
    pick(from).forEach((el, i) => {
      const copy = copies[i];
      if (el instanceof HTMLCanvasElement) {
        if (el.width && el.height) (copy as HTMLCanvasElement).getContext("2d")?.drawImage(el, 0, 0);
      } else (copy as HTMLInputElement).value = (el as HTMLInputElement).value;
    });
    box.append(to);
  }
  clean(box);
  return box;
}

/** 지난번에 이 기기에 저장해 둔 화면. 새로 받는 동안 먼저 보여 줘요. */
export async function savedScreen(href: string): Promise<HTMLElement | null> {
  if (NEVER_KEEP.includes(href) || !("caches" in window)) return null;
  const hit = await (await caches.open(PAGES)).match(new URL(href, location.origin).href, { ignoreVary: true });
  return hit ? readScreen(await hit.text()) : null;
}

/** 화면을 서버에서 새로 받아요 */
export async function fetchScreen(href: string, signal: AbortSignal): Promise<HTMLElement | null> {
  const res = await fetch(href, { signal });
  // 로그인이 풀려서 다른 화면이 왔으면 안 써요
  if (!res.ok || res.redirected) return null;
  const copy = res.clone();
  const screen = readScreen(await res.text());
  // 홈은 앱 파일까지 같이 챙겨야 해서 sw.js가 저장해요. 로그아웃할 때 지워 줄 sw.js가 없으면 저장하지 않아요.
  if (screen && !signal.aborted && href !== "/" && !NEVER_KEEP.includes(href) && navigator.serviceWorker?.controller)
    await caches.open(PAGES).then((c) => c.put(new URL(href, location.origin).href, copy)).catch(() => {});
  return screen;
}

/** 받은 글(HTML)을 화면으로 바꿔요. 나중에 도착한 조각은 스크립트가 끼우는데, 여기서는 스크립트가 안 돌아서 직접 끼워요. */
function readScreen(html: string): HTMLElement | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const [, kind, a, b] of html.matchAll(/\$R([CRS])\("([^"]+)","([^"]+)"/g)) {
    const part = doc.getElementById(kind === "S" ? a : b);
    const slot = doc.getElementById(kind === "S" ? b : a);
    if (!part || !slot) continue;
    if (kind !== "S") {
      // 기다리는 동안 보이던 것을 짝이 맞는 끝 표시까지 지워요
      let depth = 0;
      for (let n = slot.nextSibling; n; ) {
        const next: ChildNode | null = n.nextSibling;
        if (n.nodeType === Node.COMMENT_NODE) {
          const mark = n.nodeValue ?? "";
          if (mark === "/$" || mark === "/&") {
            if (depth === 0) break;
            depth--;
          } else if (/^(\$|&)/.test(mark)) depth++;
        }
        n.remove();
        n = next;
      }
    }
    slot.replaceWith(...part.childNodes);
    part.remove();
  }
  const main = doc.querySelector("main");
  if (!main || main.querySelector("[data-loading]")) return null;
  const box = document.createElement("div");
  box.className = main.className;
  box.append(...[...main.children].filter((el) => !(el as HTMLElement).hidden).map((el) => document.importNode(el, true)));
  clean(box);
  return box;
}

/** 아직 못 받은 화면 대신 보여 줄, 제목과 빈 칸 (불러오는 중 모양과 같아요) */
export function blankScreen(className: string, title: string, sub: string): HTMLElement {
  const box = document.createElement("div");
  box.className = className;
  const add = (tag: string, cls: string, text = "", to: HTMLElement = box) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    to.append(el);
    return el;
  };
  add("div", "h-6"); // 뒤로 버튼과 종이 있는 줄
  if (title) {
    const head = add("div", "pt-2");
    if (sub) add("p", "text-sm font-medium text-brand-500", sub, head);
    add("p", "text-[26px] font-extrabold tracking-tight text-stone-900", title, head);
  }
  const list = add("div", "flex flex-col gap-4 py-2");
  for (let i = 0; i < 4; i++) add("div", "h-28 animate-pulse rounded-[28px] bg-white/70", "", list);
  return box;
}
