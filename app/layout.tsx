import type { Metadata } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

// 링크 미리보기(OG)의 이미지 주소를 절대 주소로 만들기 위한 기준 주소. Vercel에서는 프로젝트 도메인을 자동으로 쓴다.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

const TITLE = '2026 단톡방 대상 시상식';
const DESCRIPTION = '카카오톡 단톡방 대화 파일로 올해의 수상자를 발표하는 시상식 생중계. 대화는 브라우저에서만 분석되며 서버에 저장되지 않아요.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: 'website', locale: 'ko_KR', siteName: TITLE, title: TITLE, description: DESCRIPTION },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* 한 페이지짜리 앱이라 전역 폰트 링크로 충분하다 */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;900&family=Noto+Sans+KR:wght@400;500;700&family=Nanum+Gothic+Coding:wght@400;700&family=Playfair+Display:wght@700;900&display=swap"
        />
      </head>
      <body>
        {children}
        {/* 방문·기능 사용 통계만 센다. 대화 내용은 어떤 이벤트에도 넣지 않는다 (lib/analytics.ts) */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
