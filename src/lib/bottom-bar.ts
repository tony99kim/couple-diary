import { useEffect } from "react";

// 막대와 버튼이 같이 떠 있을 수 있어서, 하나가 사라져도 남은 것이 있으면 그대로 둬요
let count = 0;

/** 화면 아래에 떠 있는 막대나 버튼이 있을 때 켜요. "맨 위로" 버튼이 그 위로 비켜나요 (globals.css). */
export function useBottomBar(on: boolean) {
  useEffect(() => {
    if (!on) return;
    count++;
    document.documentElement.dataset.bottomBar = "1";
    return () => {
      if (--count === 0) delete document.documentElement.dataset.bottomBar;
    };
  }, [on]);
}

/** 여러 개 고르는 동안 켜요. 새로 적는 + 버튼이 숨어요 (globals.css의 add-fab). 화면을 떠나면 저절로 꺼져요. */
export function usePickingFlag(on: boolean) {
  useEffect(() => {
    if (!on) return;
    document.documentElement.dataset.picking = "1";
    return () => {
      delete document.documentElement.dataset.picking;
    };
  }, [on]);
}
