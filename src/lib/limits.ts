/** 글자 수 상한. 적는 칸(maxLength)과 서버가 같은 값을 써서, 저장할 때 말없이 잘리는 글이 없게 해요. */
export const MAX = { title: 100, diary: 20000, comment: 2000, prayer: 1000, mood: 100, answer: 2000, memo: 500, review: 3000, nickname: 20, selfNote: 5000, selfTitle: 60, selfTopic: 12 } as const;
