/** 글자 수 상한. 적는 칸(maxLength)과 서버가 같은 값을 써서, 저장할 때 말없이 잘리는 글이 없게 해요. */
export const MAX = { title: 100, diary: 20000, comment: 2000, prayer: 1000, mood: 100, talk: 60, answer: 2000, memo: 500, review: 3000, nickname: 20, noteMemo: 200, dotLine: 20, find: 50 } as const;
/** 아직 안 한 "이따 말해줄게"를 한 사람이 담을 수 있는 수 */
export const TALKS_MAX = 30;
/** 둘이 합쳐 캐릭터에게 알려 줄 수 있는 유행어 수 */
export const DOT_LINES_MAX = 60;
