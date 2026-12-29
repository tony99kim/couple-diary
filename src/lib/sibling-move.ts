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

/** 어느 쪽으로 넘어왔는지. 일기마다 화면이 새로 만들어져서 바깥에 적어 둬요. */
let came: { id: string; way: 1 | -1 } | null = null;

export const setArrival = (id: string, way: 1 | -1) => {
  came = { id, way };
};

export const takeArrival = (id: string) => {
  const way = came?.id === id ? came.way : null;
  came = null;
  return way;
};
