/** 이름을 모르는 링크에 붙일 이름 ("인스타그램", "네이버 지도") */
export const linkName = (url: string) => linkLabel(url).replace(/에서 보기$/, "").slice(0, 40);

/** 링크 주소를 보기 좋은 이름으로 ("인스타그램에서 보기" 등) */
export function linkLabel(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("instagram")) return "인스타그램에서 보기";
    if (host.includes("naver")) return "네이버 지도에서 보기";
    if (host.includes("kakao")) return "카카오맵에서 보기";
    if (host.includes("google")) return "구글 지도에서 보기";
    if (host.includes("youtube") || host.includes("youtu.be")) return "유튜브에서 보기";
    return host;
  } catch {
    return "링크 열기";
  }
}
