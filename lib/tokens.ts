// 단어 추출: 인기 단어 · 말버릇 · 사건의 단어가 같은 토큰화를 쓴다.

// 많이 쓴 단어에서 제외할 2글자 불용어 (1글자 단어는 전부 제외)
export const STOPWORDS = new Set([
  '진짜', '그냥', '근데', '아니', '이제', '완전', '너무', '그리고', '그래서',
  '이거', '그거', '저거', '지금', '우리', '오늘', '내일', '어제', '그럼',
  '하는', '해서', '했는', '있는', '없는', '같은', '이건', '그건',
  '아직', '다시', '정말', '제발', '일단', '혹시', '그래', '아냐', '맞아',
  '나도', '내가', '니가', '네가', '여기', '거기', '이번', '다음', '하고',
  '해도', '하면', '해야', '할까', '했어', '해봐', '하자', '가자', '있어',
  '없어', '같아', '아마', '약간', '많이', '다들', '모두', '보고', '봤어',
  '싶다', '일이', '나는', '너는', '하나', '때문', '제일', '같이', '대박', '생각', '뭘까', '미쳤다',
]);

const PARTICLES = [
  '에서', '에게', '한테', '으로', '이랑', '까지', '부터', '처럼', '보다',
  '은', '는', '가', '을', '를', '에', '의', '로', '와', '과', '랑', '만', // '이'·'도'는 "화이트데이", "제주도"처럼 단어 일부라서 뺀다
];

const RE_TOKEN = /[가-힣a-zA-Z0-9]+|[ㄱ-ㅎㅏ-ㅣ]{2,}/g;
const RE_URL = /https?:\/\/\S+/g;
const RE_HANGUL = /^[가-힣]+$/;
const RE_JAMO = /^[ㄱ-ㅎㅏ-ㅣ]+$/;
const RE_LAUGH_ONLY = /^[ㅋㅎㅠㅜㅡ]+$/;
const MAX_TOKENS_PER_MESSAGE = 60;

function stripParticle(w: string): string {
  if (!RE_HANGUL.test(w)) return w;
  for (const p of PARTICLES) {
    if (w.endsWith(p) && w.length - p.length >= 2) return w.slice(0, -p.length);
  }
  return w;
}

/** 메시지 → 토큰 목록 (소문자, 조사 제거, URL 제외). 한 글자 토큰도 포함한다(바이그램용). */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  const matches = text.replace(RE_URL, ' ').match(RE_TOKEN);
  if (!matches) return out;
  for (const tok of matches) {
    if (out.length >= MAX_TOKENS_PER_MESSAGE) break;
    out.push(stripParticle(tok.toLowerCase()));
  }
  return out;
}

/** 인기 단어 후보인가: 2글자 이상, 숫자만 아님, 자음/모음만 아님, 불용어 아님 */
export function isWord(t: string): boolean {
  return t.length >= 2 && !/^\d+$/.test(t) && !RE_JAMO.test(t) && !STOPWORDS.has(t);
}

/** 말버릇 후보 단어: 단어 조건에 더해 "ㄹㅇ", "ㅇㅈ" 같은 자음 줄임말도 허용(웃음/울음 표현 제외) */
export function isPhraseToken(t: string): boolean {
  if (t.length < 2 || /^\d+$/.test(t) || STOPWORDS.has(t)) return false;
  return !(RE_JAMO.test(t) && RE_LAUGH_ONLY.test(t));
}

/** 바이그램 구성 요소로 쓸 수 있는가 (웃음/숫자 단독 제외) */
export function isBigramPart(t: string): boolean {
  return !/^\d+$/.test(t) && !RE_LAUGH_ONLY.test(t);
}
