/** 부드럽게 움직이되, 휴대폰에서 움직임을 줄여 뒀으면 바로 가요. */
export const smoothScroll = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** 맨 위로 올려요. */
export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: smoothScroll() });
}
