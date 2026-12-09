/** 사진 경로 "uid/abc.webp" → 미리보기 경로 "uid/thumb/abc.webp" */
export function thumbPath(path: string) {
  const i = path.indexOf("/");
  return i < 0 ? `thumb/${path}` : `${path.slice(0, i)}/thumb/${path.slice(i + 1)}`;
}

/** 원본 사진 주소 */
export const photoSrc = (path: string) => `/api/photo/${path}`;
/** 작은 미리보기 주소 (미리보기가 없는 예전 사진은 원본이 나와요) */
export const thumbSrc = (path: string) => `/api/photo/${path}?s=thumb`;
