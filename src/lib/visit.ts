/** 두 사람이 같은 곳에 사진을 따로 올려도 한쪽이 빠지지 않게, 합쳤을 때는 이만큼까지 남겨요 (고르는 건 6장까지) */
export const VISIT_PHOTOS_MAX = 12;

/**
 * 화면을 연 뒤 상대가 사진을 바꿨을 때: 내가 빼고 더한 것만 지금 목록에 반영해요.
 * base = 화면을 열었을 때, mine = 내 화면, now = 지금 저장된 목록
 */
export function mergePhotos(base: string[], mine: string[], now: string[]): string[] {
  const removed = new Set(base.filter((p) => !mine.includes(p)));
  const added = mine.filter((p) => !base.includes(p) && !now.includes(p));
  return [...now.filter((p) => !removed.has(p)), ...added].slice(0, VISIT_PHOTOS_MAX);
}

/** 내가 후기를 쓰는 사이 상대도 후기를 남겼으면 둘 다 남겨요 (상대 글 아래에 내 글) */
export function mergeReview(base: string | null, mine: string | null, now: string | null): string | null {
  const b = base?.trim() || null;
  const m = mine?.trim() || null;
  const n = now?.trim() || null;
  if (m === b) return n;
  if (!n || n === b) return m;
  if (!m || n.includes(m)) return n;
  return m.includes(n) ? m : `${n}\n\n${m}`;
}
