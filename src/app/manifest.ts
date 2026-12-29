import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "오늘의 우리",
    short_name: "오늘의 우리",
    description: "둘만의 교환일기",
    start_url: "/",
    display: "standalone",
    // 안드로이드: 인스타·지도 앱의 "공유" 목록에 이 앱이 떠서 바로 위시에 담을 수 있어요
    share_target: {
      action: "/wish/share",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
    // 안드로이드: 앱 아이콘을 길게 누르면 나와요
    shortcuts: [
      { name: "일기 쓰기", url: "/diary/new", icons: [{ src: "/icons/shortcut-diary.png", sizes: "192x192", type: "image/png" }] },
      { name: "마음 남기기", url: "/mood", icons: [{ src: "/icons/shortcut-mood.png", sizes: "192x192", type: "image/png" }] },
      { name: "오늘의 기도", url: "/#prayer", icons: [{ src: "/icons/shortcut-prayer.png", sizes: "192x192", type: "image/png" }] },
    ],
    background_color: "#fff6f3",
    theme_color: "#fff6f3",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
