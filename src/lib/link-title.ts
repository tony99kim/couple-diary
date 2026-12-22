import "server-only";

// 네이버 지도만 확인했어요. 인스타그램은 서버에 게시물 제목을 주지 않고(로그인 화면), 한 게시물에 여러 곳이 나오는 일도 많아서 뺐어요.
const ALLOWED = /(^|\.)(naver\.me|naver\.com)$/i;
const UA = "Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

export type Trace = { url: string; status?: number; note?: string }[];

/**
 * 네이버 지도 링크에서 가게 이름을 찾아요.
 * 아무 주소나 서버가 열지 않게 아는 사이트만, 5초 안에, 앞부분만 읽어요. 못 찾으면 빈 값이에요.
 */
export async function findLinkTitle(raw: string, trace?: Trace): Promise<string> {
  let url: URL;
  try {
    url = new URL(raw.trim().slice(0, 2000));
  } catch {
    return "";
  }
  const deadline = AbortSignal.timeout(5000);
  try {
    let res: Response | null = null;
    for (let i = 0; i < 6; i++) {
      if (!/^https?:$/.test(url.protocol) || !ALLOWED.test(url.hostname)) {
        trace?.push({ url: url.href, note: "not allowed" });
        return "";
      }
      // 네이버 지도 장소 주소는 화면이 비어 있어서, 같은 장소의 모바일 페이지에서 이름을 읽어요
      // (공유 링크는 map.naver.com/?pinId=123, 웹 주소는 map.naver.com/p/entry/place/123)
      const place = url.hostname.endsWith("map.naver.com") && (url.pathname.match(/place\/(\d+)/)?.[1] ?? url.searchParams.get("pinId"));
      if (place && /^\d+$/.test(place)) url = new URL(`https://m.place.naver.com/place/${place}/home`);
      res = await fetch(url, { redirect: "manual", signal: deadline, headers: { "user-agent": UA, "accept-language": "ko-KR,ko;q=0.9" } });
      trace?.push({ url: url.href, status: res.status });
      const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!next) break;
      url = new URL(next, url);
      res = null;
    }
    if (!res?.ok) return "";
    const html = (await readSome(res, 400_000)).replace(/\s+/g, " ");
    const pick = (re: RegExp) => html.match(re)?.[1]?.trim() ?? "";
    let title =
      pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i) ||
      pick(/<title[^>]*>([^<]+)<\/title>/i);
    trace?.push({ url: url.href, note: `raw title: ${title.slice(0, 120)} (html ${html.length})` });
    title = decodeEntities(title)
      // 네이버 제목 끝에 보이지 않는 제어 문자가 붙어 와요
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .replace(/\s*[:|\-–]\s*(네이버( 지도| 플레이스)?)\s*$/i, "")
      .trim();
    if (/^(네이버 ?지도|네이버|login|로그인)$/i.test(title)) return "";
    return title.slice(0, 100);
  } catch (e) {
    trace?.push({ url: url.href, note: `error: ${String(e).slice(0, 200)}` });
    return "";
  }
}

async function readSome(res: Response, max: number) {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < max) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function decodeEntities(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
