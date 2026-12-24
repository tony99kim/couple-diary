/** 맨 위로 부드럽게 올려요. 휴대폰에서 움직임을 줄여 뒀으면 바로 올라가요. */
export function scrollToTop() {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
}
