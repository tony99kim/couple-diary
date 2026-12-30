import { todayKST } from "@/lib/time";

/**
 * 오른쪽 위 버튼이 불러오는 동안에도 다 불러온 뒤와 같은 모양이게, 지난번 값을 이 기기에 적어 둬요 (숫자만).
 * 화면을 그리기 전에 KEPT_SCRIPT(app/layout.tsx)가 <html>에 옮겨 놓으면 globals.css가 그려 줘요.
 */
const BELL = "kept:bell";
const STAMPS = "kept:stamps";

const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 저장소를 못 쓰면 다음에 켤 때만 빈 모양으로 시작해요
  }
};

/** 안 읽은 알림 수 */
export function keepBell(count: number) {
  const html = document.documentElement;
  if (count > 0) {
    html.dataset.bell = "1";
    html.style.setProperty("--bell", `"${count > 9 ? "9+" : count}"`);
  } else delete html.dataset.bell;
  save(BELL, String(count));
}

/** 오늘 찍은 도장 수. 날이 바뀌면 안 써요. */
export function keepStamps(count: number) {
  document.documentElement.dataset.stamps = String(count);
  save(STAMPS, `${todayKST()} ${count}`);
}

/** 위와 같은 일을 첫 화면을 그리기 전에 해요 (324e5: 한국 시간 9시간). data-tab은 지금 하단 메뉴로, 기준은 nav.tsx와 같아요. */
export const KEPT_SCRIPT = `try{var h=document.documentElement,p=location.pathname.split("/")[1];h.dataset.tab=/^(|prayer.*|mood.*|cycle.*)$/.test(p)?"home":p;var b=+localStorage.getItem("${BELL}"),s=(localStorage.getItem("${STAMPS}")||"").split(" ");if(b>0){h.dataset.bell="1";h.style.setProperty("--bell",'"'+(b>9?"9+":b)+'"')}if(s[0]===new Date(Date.now()+324e5).toISOString().slice(0,10))h.dataset.stamps=s[1]}catch(e){}`;
