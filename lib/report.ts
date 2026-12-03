// 파싱 실패 리포트: 대화 내용 없이 "줄 형식"만 뽑는다.
// 글자는 종류만 남긴다 (숫자 → 9, 한글 덩어리 → 가, 영문 덩어리 → A, 그 밖의 글자 → ?).
// 형식을 알려 주는 낱말(오전·오후·년·월·일·요일·사진 …)만 그대로 둔다. 이름과 말한 내용은 남지 않는다.
export type DeviceKind = 'android' | 'iphone' | 'pc' | 'other';
export const DEVICE_LABEL: Record<DeviceKind, string> = { android: '안드로이드', iphone: '아이폰', pc: 'PC', other: '기타' };

const KEEP = new Set(['오전', '오후', '년', '월', '일', '요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일', '사진', '이모티콘', '동영상', 'AM', 'PM', 'am', 'pm']);
const SHAPE_MAX = 64; // 헤더 형식은 줄 앞부분에 있으므로 앞 64자만 본다
const SCAN_LINES = 40_000; // 아주 큰 파일에서도 리포트가 오래 걸리지 않게
const HANGUL = /[가-힣ㄱ-ㅎㅏ-ㅣ]/;
const LATIN = /[A-Za-z]/;
const PUNCT = /[\s.,:;\-[\]()/~!?'"@#%&*+=<>_]/;

/** 한 줄을 형식 문자열로 바꾼다. 예) "2026년 3월 5일 오후 3:24, 홍길동 : 안녕" → "9999년 9월 9일 오후 9:99, 가 : 가" */
export function lineShape(line: string): string {
  const chars = [...line.trim()]; // 코드포인트 단위 (이모지가 반으로 갈리지 않게)
  const cut = chars.slice(0, SHAPE_MAX);
  let out = '';
  let i = 0;
  const run = (test: RegExp) => {
    let j = i;
    while (j < cut.length && test.test(cut[j])) j++;
    const word = cut.slice(i, j).join('');
    i = j;
    return word;
  };
  while (i < cut.length) {
    const ch = cut[i];
    if (/\d/.test(ch)) { out += '9'; i++; }
    else if (HANGUL.test(ch)) { const w = run(HANGUL); out += KEEP.has(w) ? w : '가'; }
    else if (LATIN.test(ch)) { const w = run(LATIN); out += KEEP.has(w) ? w : 'A'; }
    else if (PUNCT.test(ch)) { out += ch === '\t' ? ' ' : ch; i++; }
    else { out += '?'; i++; }
  }
  return chars.length > SHAPE_MAX ? `${out}…` : out;
}

export interface ReportData {
  ext: string;
  bytes: number;
  lines: number;
  blankLines: number;
  crlf: boolean;
  bom: boolean;
  brokenChars: number; // 인코딩이 깨진 글자(�) 수
  looksZip: boolean;
  head: string[]; // 처음 6줄의 형식
  top: { shape: string; count: number }[]; // 가장 많은 줄 형식
  scanned: number;
}

export function analyzeFormat(raw: string, fileName = '', bytes = raw.length): ReportData {
  const bom = raw.charCodeAt(0) === 0xfeff;
  const body = bom ? raw.slice(1) : raw;
  const lines = body.split(/\r?\n/);
  const nonBlank = lines.filter((l) => l.trim());
  const scan = nonBlank.length > SCAN_LINES ? nonBlank.slice(0, SCAN_LINES) : nonBlank;
  const counts = new Map<string, number>();
  for (const l of scan) {
    const k = lineShape(l);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([shape, count]) => ({ shape, count }));
  // 파일 이름에는 방 이름이 들어 있을 수 있어 확장자만 쓴다
  const ext = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : '';
  return {
    ext,
    bytes,
    lines: lines.length,
    blankLines: lines.length - nonBlank.length,
    crlf: /\r\n/.test(body.slice(0, 5000)),
    bom,
    brokenChars: (body.match(/�/g) ?? []).length,
    looksZip: raw.startsWith('PK') || ext === 'zip',
    head: nonBlank.slice(0, 6).map(lineShape),
    top,
    scanned: scan.length,
  };
}

export function platformGuess(ua: string): DeviceKind {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iphone';
  if (/Android/i.test(ua)) return 'android';
  if (/Windows|Macintosh|Linux|X11|CrOS/i.test(ua)) return 'pc';
  return 'other';
}

export function browserLabel(ua: string): string {
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /KAKAOTALK/i.test(ua) ? '카카오톡 앱 내 브라우저' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'Firefox' : '';
  return [os, br].filter(Boolean).join(' ');
}

/** 사람이 복사해 보낼 텍스트. 대화 내용과 이름은 들어 있지 않다. */
export function formatReport(d: ReportData, device: DeviceKind, extra: { when?: string; browser?: string } = {}): string {
  const kb = d.bytes >= 1024 * 1024 ? `${(d.bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(d.bytes / 1024))}KB`;
  const n = (v: number) => v.toLocaleString('ko-KR');
  return [
    '[단톡방 시상식 · 파싱 실패 리포트]',
    '※ 대화 내용과 이름은 들어 있지 않습니다. (9=숫자, 가=한글, A=영문, ?=기타 글자)',
    '',
    `기기: ${DEVICE_LABEL[device]}${extra.browser ? ` / ${extra.browser}` : ''}`,
    `시각: ${extra.when ?? new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    `파일: .${d.ext || '?'} / ${kb} / ${n(d.lines)}줄 (빈 줄 ${n(d.blankLines)})`,
    `줄바꿈 ${d.crlf ? 'CRLF' : 'LF'} / BOM ${d.bom ? '있음' : '없음'} / 깨진 글자 ${d.brokenChars}개${d.looksZip ? ' / ZIP 파일로 보임' : ''}`,
    '',
    '처음 6줄의 형식',
    ...d.head.map((s, i) => `${i + 1}. ${s}`),
    '',
    `가장 많은 줄 형식 (앞 ${n(d.scanned)}줄 기준)`,
    ...d.top.map((t) => `${String(t.count).padStart(6)}회  ${t.shape}`),
  ].join('\n');
}
