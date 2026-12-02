// AI로 보내기 전에 걸러내는 규칙. 개인정보(전화번호·계좌·주소·이메일·주민번호·링크)와 욕설이 든 메시지는 후보에서 뺀다.
// 가리는 것이 아니라 "통째로 제외"한다: 일부만 지우면 맥락에서 복원될 수 있다.

const PII: RegExp[] = [
  /\d{2,3}[-.\s]?\d{3,4}[-.\s]?\d{4}/, // 전화번호
  /\d{6}[-\s]?[1-4]\d{6}/, // 주민등록번호
  /\d{2,6}-\d{2,6}-\d{2,8}(-\d{1,4})?/, // 계좌번호 (하이픈형)
  /\d{10,}/, // 긴 숫자열 (계좌·카드·송장번호)
  /[\w.+-]+@[\w-]+\.[\w.]+/, // 이메일
  /https?:\/\/|www\./i, // 링크
  /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(특별시|광역시|특별자치시|특별자치도|도)?\s?[가-힣]+(시|군|구)\s/, // 시·도 + 시·군·구
  /[가-힣0-9]+(로|길|번길)\s?\d+(-\d+)?(\s|$)/, // 도로명 주소
  /[가-힣]+동\s?\d+(-\d+)?번?지/, // 지번 주소
  /\d+동\s?\d+호/, // 아파트 동·호수
  /(계좌|농협|국민|신한|우리|하나|카카오뱅크|토스뱅크|기업|새마을)\s?\d{2,}/, // "국민 1234…" 식 계좌 안내
];

const PROFANITY = [
  '씨발', '시발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '좆', '존나', '졸라', '개새', '새끼', '지랄', 'ㅈㄹ', '꺼져', '닥쳐', '엿먹', '미친놈', '미친년', '썅', '염병',
  'fuck', 'shit', 'bitch',
];

export const hasPii = (t: string): boolean => PII.some((re) => re.test(t));
export const hasProfanity = (t: string): boolean => {
  const s = t.toLowerCase().replace(/[\s.~!?]+/g, '');
  return PROFANITY.some((w) => s.includes(w));
};

/** AI에 보내도 되는 메시지인가 */
export const isSafeForAi = (t: string): boolean => !hasPii(t) && !hasProfanity(t);

/** ㅋㅋㅋ·ㅎㅎ·기호만 있는 메시지는 명대사 후보로 부적절 */
export const hasSubstance = (t: string, minWordChars = 4): boolean => (t.match(/[가-힣a-zA-Z0-9]/g) ?? []).filter((c) => !/[ㅋㅎㅠㅜ]/.test(c)).length >= minWordChars;
