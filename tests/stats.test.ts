import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseKakao, type ChatMessage } from '../lib/parser';
import { computeStats, defaultYear, yearCounts } from '../lib/stats';
import { createEngine } from '../lib/engine';

// "YYYY-MM-DD HH:MM[:SS]" → 메시지
let clock = 0;
const msg = (sender: string, at: string, text = '안녕하세요 반갑습니다', type: ChatMessage['type'] = 'text'): ChatMessage => ({
  sender, text, type, timestamp: new Date(at.replace(' ', 'T') + (at.length === 16 ? ':00' : '') + (clock = 0, '')),
});
const at = (day: number, h: number, m = 0, s = 0, month = 3, year = 2026) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
const award = (s: ReturnType<typeof computeStats>, id: string) => s.awards.find((a) => a.id === id)!;

describe('연도', () => {
  const all = [
    msg('a', at(1, 10, 0, 0, 12, 2025)),
    ...Array.from({ length: 5 }, (_, i) => msg('a', at(1, 10, i, 0, 1, 2026))),
  ];
  it('기본은 메시지가 가장 많은 해, 선택하면 그 해만 집계', () => {
    expect(yearCounts(all)).toEqual([{ year: 2025, count: 1 }, { year: 2026, count: 5 }]);
    expect(defaultYear(yearCounts(all))).toBe(2026);
    expect(computeStats(all).totalMessages).toBe(5);
    expect(computeStats(all, { year: 2025 }).totalMessages).toBe(1);
  });
});

describe('상: 동점 · 최소 표본 · 분산', () => {
  it('횟수형 상은 3건 미만이면 주지 않고, 같은 값이면 공동 수상', () => {
    const all = [
      msg('가', at(1, 10), '사진', 'photo'), msg('나', at(1, 10, 1), '사진', 'photo'), // 1장씩: 상 없음
      ...['다', '라'].flatMap((n, k) => [0, 1, 2].map((i) => msg(n, at(2, 10, k * 10 + i), '사진', 'photo'))), // 3장 동점
    ];
    const a = award(computeStats(all), 'paparazzi');
    expect(a.winner?.value).toBe(3);
    expect([a.winner!.sender, ...a.coWinners].sort()).toEqual(['다', '라']);
  });

  it('비율 상은 방 평균의 30%에 못 미치는 사람이 휩쓸지 못한다', () => {
    // 새벽 메시지 3개/3개 = 100%이지만 총 3개뿐인 사람 vs 400개 중 20%가 새벽인 사람
    const heavy = Array.from({ length: 400 }, (_, i) => msg('많은', at(1 + (i % 20), i % 5 === 0 ? 2 : 14, i % 50)));
    const light = [0, 1, 2].map((i) => msg('적은', at(3, 1, i)));
    const a = award(computeStats([...heavy, ...light]), 'dawn');
    expect(a.winner?.sender).toBe('많은');
  });

  it('한 사람이 3개 이상 이기면 근소한 상은 차순위에게 특별상으로 넘어간다', () => {
    const all: ChatMessage[] = [];
    // 가: 메시지/ㅋ/사진 모두 1위, 나: 모두 2위
    for (let i = 0; i < 60; i++) all.push(msg('가', at(1 + (i % 25), 10, i % 60), i % 3 === 0 ? 'ㅋㅋㅋ 정말 웃기네요' : '그렇군요 알겠습니다 정말'));
    for (let i = 0; i < 50; i++) all.push(msg('나', at(1 + (i % 25), 11, i % 60), i % 3 === 0 ? 'ㅋㅋ 그러네요 정말' : '네 알겠어요 그렇네요'));
    for (let i = 0; i < 6; i++) all.push(msg('가', at(2, 15, i), '사진', 'photo'));
    for (let i = 0; i < 4; i++) all.push(msg('나', at(2, 16, i), '사진', 'photo'));
    const s = computeStats(all);
    const winsOfGa = s.awards.filter((a) => a.winner?.sender === '가');
    const before = 5; // 분산하지 않으면 수다왕·웃음·장문·파파라치·시동꾼 5개
    expect(winsOfGa.length).toBeLessThan(before);
    expect(s.awards.some((a) => a.special && a.winner?.sender === '나')).toBe(true);
  });
});

describe('관계 분석', () => {
  // 가↔나는 서로 바로 받아치고(단짝), 다는 가에게만 자꾸 반응하고 가는 다에게 반응하지 않는다(짝사랑)
  const all: ChatMessage[] = [];
  let day = 1;
  for (let round = 0; round < 40; round++, day = (day % 25) + 1) {
    const d = day;
    all.push(msg('가', at(d, 20, 0, 0)), msg('나', at(d, 20, 0, 30)), msg('가', at(d, 20, 1, 0)), msg('나', at(d, 20, 1, 30)));
    all.push(msg('가', at(d, 22, 0, 0)), msg('다', at(d, 22, 0, 20)));
    // 다 → (3시간 뒤 새 대화) 다 혼자 말하고 끝: 가는 반응하지 않는다
    all.push(msg('다', at(d, 23, 59, 0)));
  }
  const s = computeStats(all);

  it('💞 단짝상: 서로 반응이 많은 두 사람', () => {
    expect(award(s, 'soulmate').winner?.sender).toBe('가 & 나');
  });
  it('💔 짝사랑상: 한쪽만 자주 반응한 관계, 최소 표본 기준 이상', () => {
    const a = award(s, 'crush');
    expect(a.winner?.sender).toBe('다 → 가');
    expect(a.winner!.value).toBeGreaterThanOrEqual(15);
  });
  it('표본이 적으면 관계 상이 없다', () => {
    const few = computeStats(all.slice(0, 20));
    expect(award(few, 'soulmate').winner).toBeNull();
    expect(award(few, 'crush').winner).toBeNull();
    expect(award(few, 'insa').winner).toBeNull();
  });
  it('🧲 인싸상: 여러 사람에게서 고르게 반응을 받은 사람', () => {
    const o: ChatMessage[] = [];
    // 허브는 4명 모두에게서 고르게 반응을 받고, 한 명(독점)은 한 사람에게만 받는다
    for (let i = 0; i < 30; i++) {
      const d = (i % 25) + 1, h = 8 + (i % 10);
      o.push(msg('허브', at(d, h, 0, 0)), msg(['a', 'b', 'c', 'd'][i % 4], at(d, h, 0, 20)));
      o.push(msg('독점', at(d, h, 30, 0)), msg('a', at(d, h, 30, 20)));
    }
    const a = award(computeStats(o), 'insa');
    expect(a.winner?.sender).toBe('허브');
    expect(a.winner!.value).toBeGreaterThan(3);
  });
  it('관계 그래프에 단짝 두 사람이 표시된다', () => {
    expect(s.graph?.pair).not.toBeNull();
    const names = s.graph!.pair!.map((i) => s.graph!.nodes[i].name).sort();
    expect(names).toEqual(['가', '나']);
  });
});

describe('개성', () => {
  const all: ChatMessage[] = [];
  const base = ['오늘은 날씨가 좋네요', '점심 뭐 드셨어요', '주말에 뭐 하세요', '회의가 길어졌어요', '커피 한잔 하실래요'];
  for (let i = 0; i < 120; i++) {
    const d = (i % 25) + 1;
    all.push(msg('민수', at(d, 9 + (i % 3), i % 50, 0), `${base[i % 5]} 개웃기네`));
    all.push(msg('영희', at(d, 15 + (i % 3), i % 50, 0), `${base[(i + 2) % 5]} 솔직히`));
    all.push(msg('철수', at(d, 3, i % 50, 0), `${base[(i + 1) % 5]} ㅋㅋㅋㅋㅋㅋㅋ`));
  }
  const s = computeStats(all);
  const p = (n: string) => s.personas.find((x) => x.name === n)!;

  it('🗣 말버릇: 방 평균 대비 한 사람이 유독 쓰는 표현', () => {
    expect(p('민수').phrases).toContain('개웃기네');
    expect(p('영희').phrases).toContain('솔직히');
    expect(p('민수').phrases).not.toContain('점심'); // 모두가 쓰는 말은 제외
  });
  it('웃음 스타일 · 활동 시간 판정', () => {
    expect(p('철수').laugh.style).toBe('폭주형');
    expect(p('철수').chrono.label).toBe('새벽형');
    expect(p('민수').chrono.label).toBe('아침형');
    expect(p('영희').chrono.label).toBe('낮형');
  });
});

describe('1년의 이야기', () => {
  const all: ChatMessage[] = [];
  // 60일 동안 하루 10개, 4/10에는 120개, 4/20~4/26은 거의 조용
  for (let d = 1; d <= 60; d++) {
    const date = new Date(2026, 2, d); // 3월 1일부터
    const quiet = date.getMonth() === 3 && date.getDate() >= 8 && date.getDate() <= 14;
    const n = date.getMonth() === 3 && date.getDate() === 2 ? 120 : quiet ? 1 : 10;
    for (let i = 0; i < n; i++) {
      const word = date.getMonth() === 3 && date.getDate() === 2 ? '제주도 렌트카' : '일상 이야기';
      all.push(msg(i % 2 ? '가' : '나', `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T10:${String(i % 60).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`, `${word} ${i}번째 이야기입니다`));
    }
  }
  const s = computeStats(all);
  it('평소 대비 급증한 날을 사건으로 뽑고, 그날의 단어를 보여준다', () => {
    expect(s.events[0].date).toBe('2026-04-02');
    expect(s.events[0].count).toBe(120);
    expect(s.events[0].words).toEqual(expect.arrayContaining(['제주도', '렌트카']));
  });
  it('가장 조용했던 한 주', () => {
    expect(s.quiet?.start).toBe('2026-04-08');
    expect(s.quiet?.label).toBe('4월 둘째 주');
  });
  it('끊김 없이 가장 길게 이어진 대화', () => {
    expect(s.streak!.messages).toBeGreaterThanOrEqual(100);
  });
});

describe('샘플 파일', () => {
  const s = computeStats(parseKakao(readFileSync('public/sample.txt', 'utf8')));
  it('의도한 관계와 사건이 나온다', () => {
    expect(award(s, 'soulmate').winner?.sender).toBe('민준 & 서연');
    expect(award(s, 'crush').winner?.sender).toBe('도현 → 하윤');
    expect(s.events.length).toBe(5);
    expect(s.quiet?.label).toBe('4월 둘째 주');
    expect(s.years.map((y) => y.year)).toEqual([2025, 2026]);
    expect(s.personas.find((p) => p.name === '민준')!.phrases).toEqual(expect.arrayContaining(['ㄹㅇ', '개웃기네']));
  });
  it('한 사람에게 상이 지나치게 몰리지 않는다', () => {
    const wins = new Map<string, number>();
    for (const a of s.awards) if (a.winner && a.coWinners.length === 0 && !a.winner.sender.match(/[&→]/)) wins.set(a.winner.sender, (wins.get(a.winner.sender) ?? 0) + 1);
    for (const n of wins.values()) expect(n).toBeLessThanOrEqual(3);
  });
});

describe('성능: 10만 메시지', () => {
  it('파싱 + 분석이 3초 안에 끝나고 진행률이 단조 증가한다', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const words = ['진짜', '오늘', '밥', '뭐', '먹지', 'ㅋㅋㅋㅋ', '회사', '퇴근', '언제', '가자', '맛집', '영화', '주말에', '만나'];
    const lines: string[] = [];
    let t = new Date(2026, 0, 1, 9, 0).getTime();
    for (let i = 0; i < 100000; i++) {
      t += Math.floor(rnd() * 400000);
      const d = new Date(t);
      const h = d.getHours();
      const body = Array.from({ length: 2 + Math.floor(rnd() * 8) }, () => words[Math.floor(rnd() * words.length)]).join(' ');
      lines.push(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}, 멤버${Math.floor(rnd() * 30)} : ${body}`);
    }
    const engine = createEngine();
    const marks: number[] = [];
    const t0 = performance.now();
    engine.load(lines.join('\n'), (f) => marks.push(f));
    const stats = engine.stats(undefined, (f) => marks.push(f));
    const ms = performance.now() - t0;
    expect(stats.totalMessages).toBeGreaterThan(90000);
    expect(ms).toBeLessThan(3000);
    for (let i = 1; i < marks.length; i++) expect(marks[i]).toBeGreaterThanOrEqual(marks[i - 1] - 1e-9);
    expect(marks[marks.length - 1]).toBeCloseTo(1, 5);
  });
});
