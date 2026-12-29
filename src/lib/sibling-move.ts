// 일기에서 옆 일기로 넘어갈 때는 방문 기록을 갈아 끼워요 (뒤로가기 한 번에 목록으로 가게).
// 주소만 바뀌고 바로 앞 기록은 그대로라서, "일기 목록" 버튼(back-bar.tsx)에 그렇다고 알려 줘요.
let moved = false;

export const markSiblingMove = () => {
  moved = true;
};

export const takeSiblingMove = () => {
  const was = moved;
  moved = false;
  return was;
};

/** 옆 일기 미리 보기: 넘기는 동안과 다 불러올 때까지 보여 줄 만큼만 (사진은 넘어간 뒤에 불러와요) */
export type DiaryPeek = { id: string; name: string; mine: boolean; date: string; isPrivate: boolean; title: string | null; text: string };

/** 지금 넘어가는 일기. 화면이 일기마다 새로 만들어져서 바깥에 적어 둬요. */
let arriving: DiaryPeek | null = null;

export const setArriving = (peek: DiaryPeek | null) => {
  arriving = peek;
};

export const getArriving = () => arriving;
