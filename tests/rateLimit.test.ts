import { beforeEach, describe, expect, it } from 'vitest';
import { CALLS_PER_RUN, DAILY_RUN_LIMIT, checkRun, clientIp, dayKey, resetRateLimit } from '../lib/rateLimit';

const T = Date.UTC(2026, 11, 31, 3, 0, 0);

describe('IP별 하루 AI 사용 제한', () => {
  beforeEach(resetRateLimit);

  it('시상식 한 번(runId)의 여러 호출은 1회로 센다', () => {
    for (let i = 0; i < 5; i++) expect(checkRun('1.1.1.1', 'run-aaaaaaaa', T)).toBe('ok');
  });
  it('서로 다른 runId가 5개를 넘으면 막는다', () => {
    for (let i = 0; i < DAILY_RUN_LIMIT; i++) expect(checkRun('1.1.1.1', `run-${i}-xxxxxx`, T)).toBe('ok');
    expect(checkRun('1.1.1.1', 'run-new-xxxxxx', T)).toBe('limited');
    expect(checkRun('1.1.1.1', 'run-0-xxxxxx', T)).toBe('ok'); // 이미 센 시상식의 나머지 호출은 계속 된다
  });
  it('한 runId로 호출을 무한히 부를 수는 없다', () => {
    for (let i = 0; i < CALLS_PER_RUN; i++) expect(checkRun('2.2.2.2', 'run-bbbbbbbb', T)).toBe('ok');
    expect(checkRun('2.2.2.2', 'run-bbbbbbbb', T)).toBe('limited');
  });
  it('IP마다 따로 센다', () => {
    for (let i = 0; i < DAILY_RUN_LIMIT; i++) checkRun('1.1.1.1', `r${i}-xxxxxxxx`, T);
    expect(checkRun('3.3.3.3', 'r-other-xxxx', T)).toBe('ok');
  });
  it('한국 시간 자정이 지나면 풀린다', () => {
    for (let i = 0; i < DAILY_RUN_LIMIT; i++) checkRun('1.1.1.1', `r${i}-xxxxxxxx`, T);
    expect(checkRun('1.1.1.1', 'r-new-xxxxxxx', T)).toBe('limited');
    expect(checkRun('1.1.1.1', 'r-new-xxxxxxx', T + 24 * 3600_000)).toBe('ok');
    expect(dayKey(Date.UTC(2026, 11, 31, 14, 59))).toBe('2026-12-31');
    expect(dayKey(Date.UTC(2026, 11, 31, 15, 0))).toBe('2027-01-01');
  });
  it('프록시 헤더에서 IP를 읽는다', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }))).toBe('9.9.9.9');
    expect(clientIp(new Headers({ 'x-real-ip': '8.8.8.8' }))).toBe('8.8.8.8');
    expect(clientIp(new Headers())).toBe('unknown');
  });
});
