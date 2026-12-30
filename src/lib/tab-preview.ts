/**
 * 옆으로 밀 때 따라 나올 옆 메뉴의 그림 (tab-swipe.tsx).
 * 본 화면은 떠날 때 베껴 두고, 아직 안 본 화면은 서버에서 한 번 받아 둬요.
 * 노트처럼 민감한 화면도 있어서 메모리에만 두고 기기에 저장하지 않아요.
 */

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

/** 아직 안 본 화면을 받아요. 나중에 도착한 조각은 스크립트가 끼우는데, 여기서는 스크립트가 안 돌아서 직접 끼워요. */
export async function fetchScreen(href: string, signal: AbortSignal): Promise<HTMLElement | null> {
  const res = await fetch(href, { signal });
  // 로그인이 풀려서 다른 화면이 왔으면 안 써요
  if (!res.ok || res.redirected) return null;
  const html = await res.text();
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
