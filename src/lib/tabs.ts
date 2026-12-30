import { BookHeart, CalendarHeart, House, MapPinned, NotebookPen } from "lucide-react";

/** 하단 메뉴. 화면을 옆으로 밀 때도 이 순서대로 넘어가요. title과 sub는 그 화면의 제목이에요 (밀 때 아직 못 받은 화면 대신 보여요). */
export const TABS = [
  { href: "/diary", label: "일기", title: "교환일기", sub: "서로의 하루", Icon: BookHeart },
  { href: "/note", label: "노트", title: "노트", sub: "", Icon: NotebookPen },
  { href: "/", label: "홈", title: "", sub: "", Icon: House },
  { href: "/plan", label: "일정", title: "우리 일정", sub: "데이트도 여행도", Icon: CalendarHeart },
  { href: "/wish", label: "위시", title: "우리 위시리스트", sub: "까먹지 말자", Icon: MapPinned },
];
