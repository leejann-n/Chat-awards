import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseKakao } from '../lib/parser';
import { computeStats } from '../lib/stats';
import { buildAiBundle, fallbackEvent, resolveSpeeches, EVENT_MSGS, PERSON_MSGS, QUOTE_POOL } from '../lib/ai';
import { hasPii, hasProfanity, isSafeForAi } from '../lib/aiSafety';
import { sanitize, validatePayload } from '../lib/aiSchema';

describe('개인정보·욕설 필터', () => {
  it('전화번호·계좌·주소·이메일·링크가 든 메시지는 제외', () => {
    for (const t of [
      '내 번호 010-1234-5678 이야', '01012345678로 연락줘', '국민 123456-01-234567 입금해줘', '계좌 3333041234567',
      'a.b@naver.com 으로 보내', 'https://example.com 봐봐', '서울시 강남구 테헤란로 123 로 와', '우리집 한강아파트 101동 1203호', '주소는 역삼동 123-45번지야',
    ]) expect(hasPii(t), t).toBe(true);
  });
  it('욕설 제외, 평범한 문장은 통과', () => {
    expect(hasProfanity('아 씨발 진짜')).toBe(true);
    expect(hasProfanity('ㅅ ㅂ')).toBe(true);
    expect(isSafeForAi('오늘 점심 뭐 먹을까 고민이다')).toBe(true);
    expect(isSafeForAi('3월 14일 회의 15시에 시작')).toBe(true);
  });
});

const raw = readFileSync('public/sample.txt', 'utf8');
const all = parseKakao(raw);
const stats = computeStats(all);
const bundle = buildAiBundle(all, stats);

describe('요청 묶음 (샘플)', () => {
  it('사건: TOP 5 각각 그날 메시지 최대 60개, 전부 그 날짜', () => {
    const r = bundle.reqs.events!;
    expect(r.events.length).toBe(stats.events.length);
    for (const e of r.events) {
      expect(e.messages.length).toBeGreaterThan(0);
      expect(e.messages.length).toBeLessThanOrEqual(EVENT_MSGS);
    }
  });
  it('사람: 메시지 샘플 30개 이하 + 통계·말버릇', () => {
    const r = bundle.reqs.people!;
    expect(r.people.length).toBeGreaterThan(0);
    for (const p of r.people) {
      expect(p.messages.length).toBeLessThanOrEqual(PERSON_MSGS);
      expect(p.facts.length).toBeGreaterThan(0);
    }
  });
  it('명대사: 후보 100개 이하, 한 사람 30개 이하, 모두 안전', () => {
    const c = bundle.reqs.quotes!.candidates;
    expect(c.length).toBeLessThanOrEqual(QUOTE_POOL);
    expect(c.length).toBeGreaterThanOrEqual(5);
    expect(c.every((x) => isSafeForAi(x.text))).toBe(true);
    const per = new Map<string, number>();
    for (const x of c) per.set(x.sender, (per.get(x.sender) ?? 0) + 1);
    expect(Math.max(...per.values())).toBeLessThanOrEqual(30);
  });
  it('예언에는 메시지 원문이 없다', () => {
    const j = JSON.stringify(bundle.reqs.prophecy);
    expect(Object.keys(bundle.reqs.prophecy!.people[0]).sort()).toEqual(['facts', 'msgs', 'name']);
    expect(j.length).toBeLessThan(6000);
  });
  it('전체 요청에 개인정보가 없다 (원문에 심어도 걸러짐)', () => {
    const tainted = parseKakao(raw + '\n2026년 6월 1일 오후 3:00, 민준 : 내 번호 010-2222-3333 저장해 줘 ㅋㅋㅋㅋㅋㅋ\n');
    const b = buildAiBundle(tainted, computeStats(tainted));
    expect(JSON.stringify(b.reqs)).not.toContain('010-2222-3333');
  });
  it('같은 파일이면 지문이 같고, 내용이 바뀌면 달라진다', () => {
    expect(buildAiBundle(all, stats).fingerprint).toBe(bundle.fingerprint);
    const changed = parseKakao(raw.replace('오늘', '어제'));
    expect(buildAiBundle(changed, computeStats(changed)).fingerprint).not.toBe(bundle.fingerprint);
  });
});

describe('서버: 요청 검증 · 출력 정리', () => {
  it('규격에 맞지 않는 요청은 거절', () => {
    expect(validatePayload('events', { events: 'x' })).toBeNull();
    expect(validatePayload('quotes', { candidates: [] })).toBeNull();
    expect(validatePayload('people', null)).toBeNull();
  });
  it('서버가 한 번 더 개인정보 메시지를 걸러낸다', () => {
    const p = validatePayload('quotes', { candidates: [...Array.from({ length: 6 }, (_, i) => ({ sender: 'a', text: `평범한 문장 ${i}번째 이야기` })), { sender: 'b', text: '전화는 010-1111-2222' }] }) as { candidates: { text: string }[] };
    expect(p.candidates.length).toBe(6);
  });
  it('명대사: 인덱스 밖·중복·사람당 3개째는 버리고 실제 후보 문장만 돌려준다', () => {
    const payload = { candidates: Array.from({ length: 10 }, (_, i) => ({ sender: i < 4 ? 'a' : 'b', text: `문장 번호 ${i}` })) };
    const out = sanitize('quotes', { results: [
      { index: 0, comment: '굿' }, { index: 0, comment: '중복' }, { index: 1, comment: '굿' }, { index: 2, comment: '3번째라 제외' },
      { index: 99, comment: '범위 밖' }, { index: 5, comment: '굿' },
    ] }, payload) as { sender: string; text: string }[];
    expect(out.map((o) => o.text)).toEqual(['문장 번호 0', '문장 번호 1', '문장 번호 5']);
  });
  it('이름·날짜가 입력에 없으면 버린다, 신뢰도 표시는 유지', () => {
    const ev = validatePayload('events', { events: [{ date: '2026-03-14', count: 100, ratio: 5, topSpeaker: '민수', words: ['이직'], messages: ['민수: 나 이직해'] }] });
    const out = sanitize('events', { results: [
      { date: '2026-03-14', title: '3월 14일 — 민수 이직 발표 대소동', summary: '민수가 이직을 알렸다', confident: true },
      { date: '2026-01-01', title: '가짜', summary: '가짜', confident: true },
    ] }, ev) as { date: string; confident: boolean }[];
    expect(out).toHaveLength(1);
    expect(out[0].confident).toBe(true);
  });
  it('소감 선택: 후보 인덱스만 허용, 실제 메시지로 복원', () => {
    const items = [{ awardId: 'dawn', title: 't', criterion: 'c', winner: 'a', candidates: [{ text: 'x1', note: 'n1' }, { text: 'x2', note: 'n2' }] }];
    const out = sanitize('speeches', { results: [{ awardId: 'dawn', pick: 1 }, { awardId: 'laugh', pick: 0 }, { awardId: 'dawn', pick: 5 }] }, { items }) as { awardId: string; pick: number }[];
    expect(out).toEqual([{ awardId: 'dawn', pick: 1 }]);
    expect(resolveSpeeches(out, { items })).toEqual({ dawn: { text: 'x2', note: 'n2' } });
    expect(resolveSpeeches([{ awardId: 'dawn', pick: 9 }], { items })).toEqual({});
  });
  it('예언 확률은 1~99로 보정, 모르는 사람은 버린다', () => {
    const payload = { year: 2027, people: [{ name: '지영', msgs: 10, facts: [] }] };
    const out = sanitize('prophecy', { results: [{ name: '지영', text: '새벽에 철학을 논할 것이다', pct: 150 }, { name: '없는사람', text: 'x', pct: 5 }] }, payload) as { pct: number }[];
    expect(out).toEqual([{ name: '지영', text: '새벽에 철학을 논할 것이다', pct: 99 }]);
  });
});

describe('기본 문구', () => {
  it('사건 제목은 많이 나온 단어 기반이며 확실하지 않음으로 표시', () => {
    const f = fallbackEvent(stats.events[0]);
    expect(f.confident).toBe(false);
    expect(f.title).toContain('대소동');
  });
});
