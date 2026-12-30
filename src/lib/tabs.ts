import { BookHeart, CalendarHeart, House, MapPinned, NotebookPen } from "lucide-react";

/** 하단 메뉴. 화면을 옆으로 밀 때도 이 순서대로 넘어가요. */
export const TABS = [
  { href: "/diary", label: "일기", Icon: BookHeart },
  { href: "/note", label: "노트", Icon: NotebookPen },
  { href: "/", label: "홈", Icon: House },
  { href: "/plan", label: "일정", Icon: CalendarHeart },
  { href: "/wish", label: "위시", Icon: MapPinned },
];
