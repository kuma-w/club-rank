import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "ClubRank - 동호회 랭킹 시스템",
  description: "배드민턴, 스타크래프트 등 동호회 게임 레이팅 및 자동 매칭 시스템",
};

/**
 * 애플리케이션 루트 레이아웃.
 * 모든 페이지에 공통으로 적용되는 HTML 구조와 토스트 알림 컴포넌트를 포함한다.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>
        {children}
        <Toaster theme="dark" />
      </body>
    </html>
  );
}
