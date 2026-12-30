import type { Metadata, Viewport } from "next";
import { KEPT_SCRIPT } from "@/lib/top-kept";
import "./globals.css";

export const metadata: Metadata = {
  title: "오늘의 우리",
  description: "둘만의 교환일기",
  appleWebApp: { capable: true, title: "오늘의 우리", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#fff6f3",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" data-theme="light" className="h-full antialiased" suppressHydrationWarning>
      <head>
        {/* 저장된 화면 모드를 첫 화면 그리기 전에 적용 (기본: 밝게). 안드로이드의 앱 설치 창은 앱이 뜨기 전에 준비돼서 여기서 맡아 둬요. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme")||"light";document.documentElement.dataset.theme=t;var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);if(d){var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="#171113"}}catch(e){}addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__install=e;dispatchEvent(new Event("install-ready"))})`,
          }}
        />
        {/* 오른쪽 위 버튼의 지난번 모양 (알림 수, 오늘의 도장) */}
        <script dangerouslySetInnerHTML={{ __html: KEPT_SCRIPT }} />
        {/* Pretendard 글꼴: 앱 안에 넣어 둬서 외부 사이트를 기다리지 않고, 오프라인에서도 그대로 보여요 */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/fonts/pretendard/pretendardvariable-dynamic-subset.css" />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
