// 1년의 이야기: 올해의 사건 · 가장 조용했던 기간 · 가장 길게 이어진 대화
import type { ChatMessage } from './parser';
import type { EventDay, QuietSpell, Streak } from './model';
import { isWord, tokenize } from './tokens';

export const MAX_EVENTS = 5;
export const STREAK_GAP_MS = 30 * 60 * 1000; // 이 시간 넘게 말이 없으면 대화가 끊긴 것
const MIN_EVENT_COUNT = 10;
const EVENT_MIN_RATIO = 2;
const MIN_STREAK_MESSAGES = 20;

const pad = (n: number) => String(n).padStart(2, '0');
export const keyToDate = (k: number) => `${Math.floor(k / 10000)}-${pad(Math.floor((k % 10000) / 100))}-${pad(k % 100)}`;
const keyToIdx = (k: number) => Math.round(Date.UTC(Math.floor(k / 10000), Math.floor((k % 10000) / 100) - 1, k % 100) / 864e5);
const idxToDate = (i: number) => {
  const d = new Date(i * 864e5);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

function median(a: number[]): number {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/** 날짜별 메시지 수 (key = YYYYMMDD 정수) */
export function countByDay(dayKeys: Int32Array): Map<number, number> {
  const m = new Map<number, number>();
  for (const k of dayKeys) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}

export function findEvents(
  msgs: ChatMessage[],
  dayKeys: Int32Array,
  senderIdx: Int32Array,
  names: string[],
  perDay: Map<number, number>,
  globalWords: Map<string, number>,
): EventDay[] {
  const base = median([...perDay.values()]);
  if (base <= 0) return [];
  const floor = Math.max(MIN_EVENT_COUNT, base * EVENT_MIN_RATIO);
  const picks = [...perDay]
    .filter(([, c]) => c >= floor)
    .sort((a, b) => b[1] / base - a[1] / base || b[0] - a[0])
    .slice(0, MAX_EVENTS);
  if (!picks.length) return [];

  const wanted = new Set(picks.map(([k]) => k));
  const dayWords = new Map<number, Map<string, number>>();
  const daySpeakers = new Map<number, Map<number, number>>();
  const dayTokens = new Map<number, number>();
  for (const k of wanted) { dayWords.set(k, new Map()); daySpeakers.set(k, new Map()); dayTokens.set(k, 0); }
  for (let i = 0; i < msgs.length; i++) {
    const k = dayKeys[i];
    if (!wanted.has(k)) continue;
    const sp = daySpeakers.get(k)!;
    sp.set(senderIdx[i], (sp.get(senderIdx[i]) ?? 0) + 1);
    if (msgs[i].type !== 'text') continue;
    const w = dayWords.get(k)!;
    for (const t of tokenize(msgs[i].text)) {
      if (!isWord(t)) continue;
      w.set(t, (w.get(t) ?? 0) + 1);
      dayTokens.set(k, dayTokens.get(k)! + 1);
    }
  }
  let allTokens = 0;
  for (const c of globalWords.values()) allTokens += c;

  return picks.map(([k, count]) => {
    const nd = Math.max(1, dayTokens.get(k)!);
    const scored: { w: string; s: number }[] = [];
    for (const [w, c] of dayWords.get(k)!) {
      const g = globalWords.get(w) ?? c;
      const lift = c / nd / (g / Math.max(1, allTokens));
      if (c >= 4 && lift > 2) scored.push({ w, s: c * Math.log(lift) });
    }
    scored.sort((a, b) => b.s - a.s || a.w.localeCompare(b.w));
    const [who, n] = [...daySpeakers.get(k)!].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    return {
      date: keyToDate(k),
      count,
      ratio: Math.round((count / base) * 10) / 10,
      topSpeaker: { name: names[who], count: n },
      words: scored.slice(0, 3).map((x) => x.w),
    };
  });
}

const NTH = ['첫째', '둘째', '셋째', '넷째', '다섯째'];

/** 연속 7일 합이 가장 작은 구간. 평소의 절반 이하일 때만 "조용했다"고 본다. */
export function findQuiet(perDay: Map<number, number>): QuietSpell | null {
  const keys = [...perDay.keys()];
  if (!keys.length) return null;
  const first = keyToIdx(Math.min(...keys));
  const last = keyToIdx(Math.max(...keys));
  const days = last - first + 1;
  if (days < 21) return null;
  const arr = new Array<number>(days).fill(0);
  let total = 0;
  for (const [k, c] of perDay) { arr[keyToIdx(k) - first] = c; total += c; }
  const normalWeek = (total / days) * 7;

  let sum = 0, best = Infinity, bestAt = 0;
  for (let i = 0; i < days; i++) {
    sum += arr[i];
    if (i >= 7) sum -= arr[i - 7];
    if (i >= 6 && sum < best) { best = sum; bestAt = i - 6; }
  }
  if (best > normalWeek * 0.5) return null;
  const start = idxToDate(first + bestAt);
  const m = Number(start.slice(5, 7)), d = Number(start.slice(8, 10));
  return {
    start,
    end: idxToDate(first + bestAt + 6),
    count: best,
    label: `${m}월 ${NTH[Math.min(4, Math.floor((d - 1) / 7))]} 주`,
    normalWeek: Math.round(normalWeek),
  };
}

/** 30분 넘는 침묵 없이 가장 오래 이어진 대화 */
export function findStreak(msgs: ChatMessage[], senderIdx: Int32Array): Streak | null {
  if (!msgs.length) return null;
  let best: Streak | null = null;
  let start = 0;
  let people = new Set<number>();
  const close = (end: number) => {
    const minutes = Math.round((msgs[end].timestamp.getTime() - msgs[start].timestamp.getTime()) / 60000);
    const count = end - start + 1;
    if (count >= MIN_STREAK_MESSAGES && (!best || minutes > best.minutes)) {
      best = { start: msgs[start].timestamp, end: msgs[end].timestamp, minutes, messages: count, people: people.size };
    }
  };
  for (let i = 0; i < msgs.length; i++) {
    if (i > 0 && msgs[i].timestamp.getTime() - msgs[i - 1].timestamp.getTime() >= STREAK_GAP_MS) {
      close(i - 1);
      start = i;
      people = new Set();
    }
    people.add(senderIdx[i]);
  }
  close(msgs.length - 1);
  return best;
}
