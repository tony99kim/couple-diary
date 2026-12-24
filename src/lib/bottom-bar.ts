import { useEffect } from "react";

/** 화면 아래에 떠 있는 막대나 버튼이 있을 때 켜요. "맨 위로" 버튼이 그 위로 비켜나요 (globals.css). */
export function useBottomBar(on: boolean) {
  useEffect(() => {
    if (!on) return;
    document.documentElement.dataset.bottomBar = "1";
    return () => {
      delete document.documentElement.dataset.bottomBar;
    };
  }, [on]);
}
