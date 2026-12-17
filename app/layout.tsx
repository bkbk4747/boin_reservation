import type { Metadata, Viewport } from "next";
import { Gowun_Dodum, Noto_Sans_KR } from "next/font/google";
import "./globals.css";

// 본문: 둥근 손글씨 느낌(고운돋움), 제목: 굵은 고딕(Noto Sans KR)
const body = Gowun_Dodum({ weight: "400", subsets: ["latin"], display: "swap", preload: false, variable: "--font-gowun" });
const display = Noto_Sans_KR({ weight: ["500", "700", "800"], subsets: ["latin"], display: "swap", preload: false, variable: "--font-noto" });

export const metadata: Metadata = {
  title: "보인고 상담실",
  description: "보인고등학교 Wee Class 상담 신청",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f7f2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${body.variable} ${display.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
