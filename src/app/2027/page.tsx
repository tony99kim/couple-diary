import type { Metadata, Viewport } from "next";
import { Gowun_Batang } from "next/font/google";
import { getFriends } from "./friends";
import Letter from "./letter";

// 2027 새해 편지: 100일 편지(/100)처럼 로그인 없이 QR 코드로 여는 한 장짜리 페이지
const serif = Gowun_Batang({ weight: ["400", "700"], subsets: ["latin"], display: "swap", variable: "--font-letter" });

export const metadata: Metadata = {
  title: "2027 새해 편지",
  description: "새해 복 많이 받아",
  robots: { index: false, follow: false },
  openGraph: { title: "2027 새해 편지", description: "새해 복 많이 받아" },
};

export const viewport: Viewport = { themeColor: "#151a40", colorScheme: "light" };

export default function NewYearPage() {
  return (
    <div className={serif.variable}>
      <Letter friends={getFriends()} />
    </div>
  );
}
