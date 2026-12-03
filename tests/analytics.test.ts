import { describe, expect, it } from 'vitest';
import { msBucket, safeProps, sizeBucket } from '../lib/analytics';

describe('분석 이벤트는 대화 내용을 담을 수 없다', () => {
  it('짧은 영문 코드·숫자·불리언만 통과', () => {
    expect(safeProps({ source: 'file', ai: true, n: 3, part: 'p3', size: '10k-50k' })).toEqual({ source: 'file', ai: true, n: 3, part: 'p3', size: '10k-50k' });
  });
  it('한글·문장·공백이 든 값은 버린다', () => {
    expect(safeProps({ room: '대학 동기', msg: 'hello world', name: 'Kim', text: '비밀번호는 1234', ok: 'ok' })).toEqual({ ok: 'ok' });
  });
  it('구간으로만 보낸다', () => {
    expect(sizeBucket(50_000)).toBe('50k+');
    expect(sizeBucket(300)).toBe('lt1k');
    expect(msBucket(1500)).toBe('1-3s');
  });
});
