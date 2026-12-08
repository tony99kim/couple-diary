// 페이지를 떠나기 전에 물어봐야 할 화면(일기 쓰기)이 등록하는 가드예요.
// guard가 true를 돌려주면 "물어볼게요"라는 뜻이고, 사용자가 고르면 proceed를 불러요.
type Guard = (proceed: () => void) => boolean;

let current: Guard | null = null;

export function setLeaveGuard(guard: Guard) {
  current = guard;
  return () => {
    if (current === guard) current = null;
  };
}

/** 떠나도 되면 바로 proceed, 물어봐야 하면 가드에 맡기고 true를 돌려줘요. */
export function leaveOrAsk(proceed: () => void): boolean {
  if (current && current(proceed)) return true;
  proceed();
  return false;
}
