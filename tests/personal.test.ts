import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseKakao } from '../lib/parser';
import { computeStats } from '../lib/stats';
import { meFor } from '../lib/personal';
import { roomLabel } from '../lib/broadcast';

const stats = computeStats(parseKakao(readFileSync('public/sample.txt', 'utf8')));

describe('나만의 결산', () => {
  it('수상자는 자기 상이 wins에, 나머지 순위는 near에 들어간다', () => {
    const me = meFor(stats, '민준')!;
    expect(me.rank).toBe(1);
    expect(me.wins.map((w) => w.id)).toContain('chatter');
    expect(me.wins.every((w) => w.won && w.rank === 1)).toBe(true);
    expect(me.near.every((w) => !w.won && w.rank >= 2)).toBe(true);
    expect(me.summary.hours).toHaveLength(24);
  });
  it('관계 상(단짝)은 두 사람 모두에게 잡힌다', () => {
    expect(meFor(stats, '서연')!.wins.map((w) => w.id)).toContain('soulmate');
    expect(meFor(stats, '민준')!.wins.map((w) => w.id)).toContain('soulmate');
  });
  it('없는 사람은 null', () => {
    expect(meFor(stats, '없는사람')).toBeNull();
  });
});

describe('방 이름', () => {
  it('비면 단톡방, "방"으로 끝나면 그대로', () => {
    expect(roomLabel('')).toBe('단톡방');
    expect(roomLabel('  대학 동기 ')).toBe('대학 동기방');
    expect(roomLabel('우리방')).toBe('우리방');
  });
});
