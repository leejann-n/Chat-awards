// Vercel Analytics 이벤트. 대화 내용·이름·파일 이름·방 이름은 절대 보내지 않는다.
// 속성 값은 "짧은 영문 소문자 코드"나 숫자·불리언만 허용해서, 실수로 문장이 들어가도 걸러진다.
const STANDALONE = process.env.NEXT_PUBLIC_STANDALONE === '1';

export type EventName =
  | 'upload_started' // source: file|sample, ai: true|false
  | 'analysis_done' // size: 규모 구간, ms: 시간 구간
  | 'analysis_failed' // reason: parse|read
  | 'ceremony_entered'
  | 'ceremony_completed'
  | 'receipt_saved'
  | 'card_saved'
  | 'share_link' // result: shared|copied|cancelled
  | 'restart'
  | 'guide_opened'
  | 'report_copied'; // device: android|iphone|pc|other

type Value = string | number | boolean;
const SAFE_CODE = /^[a-z0-9_<>+-]{1,16}$/;

export function safeProps(props: Record<string, Value | undefined>): Record<string, Value> {
  const out: Record<string, Value> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) continue;
    if (typeof v === 'string' ? SAFE_CODE.test(v) : typeof v === 'number' ? Number.isFinite(v) : typeof v === 'boolean') out[k] = v;
  }
  return out;
}

/** 메시지 수를 거친 구간으로 (정확한 수는 보내지 않는다) */
export const sizeBucket = (n: number) => (n < 1000 ? 'lt1k' : n < 10_000 ? '1k-10k' : n < 50_000 ? '10k-50k' : '50k+');
export const msBucket = (ms: number) => (ms < 1000 ? 'lt1s' : ms < 3000 ? '1-3s' : ms < 10_000 ? '3-10s' : '10s+');

export function track(name: EventName, props: Record<string, Value | undefined> = {}): void {
  if (STANDALONE || typeof window === 'undefined') return;
  void import('@vercel/analytics')
    .then((m) => m.track(name, safeProps(props)))
    .catch(() => { /* 분석이 막혀 있어도 앱은 그대로 */ });
}
