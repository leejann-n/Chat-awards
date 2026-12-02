// IP별 하루 AI 사용 횟수 제한. 외부 DB 없이 서버 인스턴스 메모리에만 둔다.
//  · "1회" = 시상식 한 번(브라우저가 한 번의 분석마다 만드는 runId). 한 번의 시상식이 AI를 5번 나눠 부르므로, 호출 수가 아니라 runId 수를 센다.
//  · 서버리스에서는 인스턴스가 여러 개이거나 재시작될 수 있어 엄밀한 제한은 아니다. 비용 폭주를 막는 '안전망' 용도다.
//  · IP 주소는 날짜가 바뀌면 지워지고, 메모리 밖으로 나가지 않으며 로그에도 남기지 않는다.
export const DAILY_RUN_LIMIT = 5;
export const CALLS_PER_RUN = 8; // 한 runId로 부를 수 있는 최대 호출 수 (정상 사용은 5)
const MAX_IPS = 20_000;

interface Entry { day: string; runs: Map<string, number> }
const table = new Map<string, Entry>();

/** 한국 시간 기준 날짜(YYYY-MM-DD). 자정에 제한이 풀린다. */
export const dayKey = (now: number) => new Date(now + 9 * 3600_000).toISOString().slice(0, 10);

export type Verdict = 'ok' | 'limited';

export function checkRun(ip: string, runId: string, now = Date.now(), limit = DAILY_RUN_LIMIT): Verdict {
  const day = dayKey(now);
  let e = table.get(ip);
  if (!e || e.day !== day) { e = { day, runs: new Map() }; table.set(ip, e); }
  const used = e.runs.get(runId);
  if (used !== undefined) {
    if (used >= CALLS_PER_RUN) return 'limited';
    e.runs.set(runId, used + 1);
    return 'ok';
  }
  if (e.runs.size >= limit) return 'limited';
  e.runs.set(runId, 1);
  if (table.size > MAX_IPS) for (const [k, v] of table) if (v.day !== day) table.delete(k);
  return 'ok';
}

export function resetRateLimit() { table.clear(); }

/** 프록시가 붙여 주는 클라이언트 IP. 없으면 한 덩어리로 취급한다. */
export function clientIp(headers: Headers): string {
  const xff = headers.get('x-forwarded-for');
  const ip = (xff ? xff.split(',')[0] : headers.get('x-real-ip') ?? '').trim();
  return ip || 'unknown';
}
