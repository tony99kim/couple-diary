import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Gowun_Batang } from "next/font/google";
import Letter from "./letter";

// 100일 편지: 로그인 없이 누구나 열 수 있는 한 장짜리 페이지 (QR 코드로 열어요)
const serif = Gowun_Batang({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-letter",
});
const display = Cormorant_Garamond({
  weight: ["400", "500"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "OUR 100 DAYS",
  description: "우리의 100일, 그리고 앞으로의 페이지",
  robots: { index: false, follow: false },
  openGraph: { title: "OUR 100 DAYS", description: "우리의 100일을 축하해" },
};

export const viewport: Viewport = {
  themeColor: "#fbf6ef",
  colorScheme: "light",
};

export default function HundredDaysPage() {
  return (
    <div className={`${serif.variable} ${display.variable}`}>
      <Letter />
    </div>
  );
}
