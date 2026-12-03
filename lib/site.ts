// 사이트 주소: 링크 공유와 저장 이미지 하단 표시에 쓴다. 커스텀 도메인은 NEXT_PUBLIC_SITE_URL로 지정.
const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

/** 공유할 주소. 로컬 파일(단독 실행 HTML)처럼 공유할 수 없는 곳이면 빈 문자열 */
export function siteUrl(): string {
  if (configured) return configured;
  if (typeof location === 'undefined' || location.protocol === 'file:' || !location.host) return '';
  return location.origin;
}

/** 이미지 하단에 적을 짧은 주소 (https:// 없이). 개발용 localhost는 적지 않는다. */
export function siteHost(): string {
  const url = siteUrl();
  if (!url) return '';
  try {
    const u = new URL(url);
    if (!configured && /^(localhost|127\.|192\.168\.|10\.)/.test(u.hostname)) return '';
    return u.host;
  } catch {
    return '';
  }
}
