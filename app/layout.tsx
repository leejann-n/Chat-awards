import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "2026 단톡방 대상 시상식",
  description: "카카오톡 단톡방 대화를 분석해 올해의 수상자를 발표합니다. 대화는 서버로 전송되지 않습니다.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;900&family=Noto+Sans+KR:wght@400;500;700&family=Nanum+Gothic+Coding:wght@400;700&family=Playfair+Display:wght@700;900&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
