/** 받침 여부에 따라 조사 선택: josa("주연", "이/가") → "주연이" */
export function josa(word: string, pair: "이/가" | "을/를" | "은/는" | "와/과" | "아/야" | "이에요/예요") {
  const ch = word.charCodeAt(word.length - 1);
  const hasBatchim = ch >= 0xac00 && ch <= 0xd7a3 ? (ch - 0xac00) % 28 !== 0 : false;
  const [a, b] = pair.split("/");
  return word + (hasBatchim ? a : b);
}
