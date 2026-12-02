// AI 심사: 사용자가 체크했을 때만, 원문 전체가 아니라 용도별로 추린 일부만 /api/ai 로 보낸다.
// 사건 · 사람 · 소감 · 명대사 · 예언 5가지를 따로 병렬 호출하고, 오는 대로 화면에 반영한다.
import type { ChatMessage } from './parser';
import type { ChatStats, EventDay } from './model';
import { AWARD_BY_ID } from './awards';
import { hasSubstance, isSafeForAi } from './aiSafety';

export type AiKind = 'events' | 'people' | 'speeches' | 'quotes' | 'prophecy';
export const AI_KINDS: AiKind[] = ['events', 'people', 'speeches', 'quotes', 'prophecy'];

/* ── 요청 (서버로 나가는 것) ───────────────────────── */
export const EVENT_MSGS = 60; // 사건 하루당 최대 메시지
export const PEOPLE_MAX = 5;
export const PERSON_MSGS = 30;
export const QUOTE_POOL = 100;
export const QUOTE_PER_SENDER = 30;
export const MAX_MSG_CHARS = 100;

export interface EventsReq {
  events: { date: string; count: number; ratio: number; topSpeaker: string; words: string[]; messages: string[] }[];
}
export interface PeopleReq {
  people: { name: string; msgs: number; facts: string[]; phrases: string[]; messages: string[] }[];
}
export interface SpeechesReq {
  items: { awardId: string; title: string; criterion: string; winner: string; candidates: { text: string; note: string }[] }[];
}
export interface QuotesReq {
  candidates: { sender: string; text: string }[];
}
export interface ProphecyReq {
  year: number;
  people: { name: string; msgs: number; facts: string[] }[];
}
export interface AiReqs {
  events?: EventsReq;
  people?: PeopleReq;
  speeches?: SpeechesReq;
  quotes?: QuotesReq;
  prophecy?: ProphecyReq;
}
export interface AiBundle { fingerprint: string; reqs: AiReqs }

/* ── 결과 (화면에서 쓰는 것) ───────────────────────── */
export interface AiEventTitle { date: string; title: string; summary: string; confident: boolean }
export interface AiPerson { name: string; title: string; toast: string }
export interface AiPick { awardId: string; pick: number }
export interface AiQuote { sender: string; text: string; comment: string }
export interface AiProphecy { name: string; text: string; pct: number }
export interface AiData {
  events?: AiEventTitle[];
  people?: AiPerson[];
  speeches?: Record<string, { text: string; note: string }>; // 상 id → AI가 고른 소감
  quotes?: AiQuote[];
  prophecy?: AiProphecy[];
}
export type AiStatus = 'loading' | 'done' | 'failed';
export interface AiState {
  on: boolean;
  status: Record<AiKind, AiStatus>;
  data: AiData;
}
export const aiOff = (): AiState => ({ on: false, status: { events: 'failed', people: 'failed', speeches: 'failed', quotes: 'failed', prophecy: 'failed' }, data: {} });
export const aiStart = (kinds: AiKind[]): AiState => ({
  on: true,
  status: Object.fromEntries(AI_KINDS.map((k) => [k, kinds.includes(k) ? 'loading' : 'failed'])) as Record<AiKind, AiStatus>,
  data: {},
});

/* ── 요청 만들기 (워커 안에서 돈다) ──────────────────── */
const cp = (s: string) => [...s].length;
const clip = (s: string, n = MAX_MSG_CHARS) => [...s.trim()].slice(0, n).join('');
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 순서를 유지한 채 n개를 고르게 솎아낸다 */
function evenly<T>(arr: T[], n: number): T[] {
  if (arr.length <= n) return arr;
  return Array.from({ length: n }, (_, i) => arr[Math.floor((i * arr.length) / n)]);
}

/** 같은 파일(같은 해)이면 같은 값: 캐시 키. 원문은 남지 않고 해시만 남는다. */
export function fingerprint(msgs: ChatMessage[], year: number): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const mix = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = (Math.imul(h2 ^ c, 0x85ebca6b) + i) >>> 0;
    }
  };
  for (const m of msgs) mix(`${m.timestamp.getTime()}|${m.sender}|${m.type}|${m.text}\n`);
  return `${year}-${msgs.length}-${h1.toString(36)}${h2.toString(36)}`;
}

const goodText = (m: ChatMessage, minLen: number) => m.type === 'text' && cp(m.text.trim()) >= minLen && isSafeForAi(m.text);

export function buildAiBundle(all: ChatMessage[], stats: ChatStats): AiBundle {
  const msgs = all.filter((m) => m.timestamp.getFullYear() === stats.year && m.type !== 'system');
  const reqs: AiReqs = {};

  // 1) 사건: 사건 날짜마다 그날 메시지 최대 60개 (시간순으로 고르게)
  if (stats.events.length) {
    const byDay = new Map<string, ChatMessage[]>();
    const wanted = new Set(stats.events.map((e) => e.date));
    for (const m of msgs) {
      const k = dayKey(m.timestamp);
      if (!wanted.has(k) || !goodText(m, 4)) continue;
      (byDay.get(k) ?? byDay.set(k, []).get(k)!).push(m);
    }
    reqs.events = {
      events: stats.events.map((e) => ({
        date: e.date, count: e.count, ratio: e.ratio, topSpeaker: e.topSpeaker.name, words: e.words,
        messages: evenly(byDay.get(e.date) ?? [], EVENT_MSGS).map((m) => `${m.sender}: ${clip(m.text)}`),
      })),
    };
  }

  // 2) 사람: 통계 + 말버릇 + 메시지 샘플 30개
  const byUser = new Map<string, string[]>();
  for (const m of msgs) if (goodText(m, 8)) (byUser.get(m.sender) ?? byUser.set(m.sender, []).get(m.sender)!).push(clip(m.text));
  const factsOf = (name: string): string[] => {
    const p = stats.personas.find((x) => x.name === name);
    const won = stats.awards.flatMap((a) => {
      const i = a.top3.findIndex((e) => e.sender === name || e.sender.split(/\s[&→]\s/).includes(name));
      return i < 0 ? [] : [`${a.title} ${i + 1}위`];
    });
    return [
      ...won,
      ...(p ? [`웃음 스타일: ${p.laugh.style}`, `활동 시간: ${p.chrono.label}`, ...(p.initiative ? [`대화 방식: ${p.initiative.label}`] : [])] : []),
    ];
  };
  const names = stats.personas.slice(0, PEOPLE_MAX).map((p) => p.name);
  if (names.length) {
    reqs.people = {
      people: names.map((name) => {
        const p = stats.personas.find((x) => x.name === name)!;
        return { name, msgs: p.msgs, facts: factsOf(name), phrases: p.phrases, messages: shuffle(byUser.get(name) ?? []).slice(0, PERSON_MSGS) };
      }),
    };
  }

  // 3) 수상 소감: 상마다 규칙으로 뽑은 후보 중에서 AI가 고른다 (후보 밖은 불가)
  const items: SpeechesReq['items'] = [];
  for (const a of stats.awards) {
    if (!a.winner) continue;
    const cands = (stats.speechCandidates[a.id] ?? []).filter((c) => isSafeForAi(c.text));
    if (cands.length < 2) continue;
    const def = AWARD_BY_ID.get(a.id);
    items.push({ awardId: a.id, title: a.title, criterion: def?.crit ?? '', winner: a.winner.sender, candidates: cands });
  }
  if (items.length) reqs.speeches = { items };

  // 4) 명대사: 후보 100개 (욕설·개인정보 제외, 한 사람 최대 30개)
  const pool = shuffle(msgs.filter((m) => goodText(m, 8) && cp(m.text.trim()) <= 80 && hasSubstance(m.text, 6)));
  const seen = new Set<string>();
  const per = new Map<string, number>();
  const candidates: QuotesReq['candidates'] = [];
  for (const m of pool) {
    const t = m.text.trim();
    if (seen.has(t) || (per.get(m.sender) ?? 0) >= QUOTE_PER_SENDER) continue;
    seen.add(t);
    per.set(m.sender, (per.get(m.sender) ?? 0) + 1);
    candidates.push({ sender: m.sender, text: t });
    if (candidates.length >= QUOTE_POOL) break;
  }
  if (candidates.length >= 5) reqs.quotes = { candidates };

  // 5) 예언: 메시지 원문 없이 통계·패턴만
  const prophets = stats.people.slice(0, 8);
  if (prophets.length) {
    reqs.prophecy = {
      year: stats.year + 1,
      people: prophets.map((p) => ({ name: p.name, msgs: p.msgs, facts: factsOf(p.name) })),
    };
  }

  return { fingerprint: fingerprint(all, stats.year), reqs };
}

/** 서버가 돌려준 소감 선택(인덱스)을 실제 메시지로 바꾼다. 후보 밖의 값은 버린다. */
export function resolveSpeeches(picks: AiPick[], req: SpeechesReq | undefined): Record<string, { text: string; note: string }> {
  const out: Record<string, { text: string; note: string }> = {};
  for (const p of picks) {
    const c = req?.items.find((i) => i.awardId === p.awardId)?.candidates[p.pick];
    if (c) out[p.awardId] = { text: c.text, note: c.note };
  }
  return out;
}

/* ── 결과가 없을 때 쓰는 기본 문구 ──────────────────── */
const md = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

/** 확실하지 않을 때: 그날 많이 나온 단어로 만든 무난한 제목 */
export function fallbackEvent(e: EventDay): AiEventTitle {
  const w = e.words[0];
  return {
    date: e.date,
    title: w ? `${md(e.date)} — '${w}' 대소동` : `${md(e.date)} — 평소의 ${e.ratio}배 대소동`,
    summary: `${e.topSpeaker.name}님이 가장 많이 말한 날, 평소의 ${e.ratio}배가 오갔습니다.`,
    confident: false,
  };
}

export function fallbackPerson(name: string, epithet: string): AiPerson {
  return { name, title: epithet, toast: `${name}님, 올 한 해 이 방을 지켜 주셔서 감사합니다. 내년에도 변함없이 부탁드립니다.` };
}

/** 예언 기본 문구 (통계 기반, 확률은 지어낸 숫자임을 감안한 장난) */
export function fallbackProphecy(name: string, facts: string[], i: number): AiProphecy {
  const f = facts.join(' ');
  const text = /새벽형/.test(f) ? `${name}님은 내년에도 새벽에 방을 지킬 것이다.`
    : /말 거는/.test(f) ? `${name}님은 내년에도 가장 먼저 말을 꺼낼 것이다.`
    : /받아치는/.test(f) ? `${name}님은 내년에도 한 박자 빠르게 받아칠 것이다.`
    : /폭주형/.test(f) ? `${name}님의 ㅋ은 내년에도 멈추지 않을 것이다.`
    : `${name}님은 내년에도 이 방의 한자리를 지킬 것이다.`;
  return { name, text, pct: 90 + ((i * 3) % 9) };
}

/* ── 캐시 (같은 파일은 다시 호출하지 않는다) ───────────── */
const CACHE_PREFIX = 'kakao-recap-ai:v1:';
const CACHE_TTL_MS = 7 * 24 * 3600 * 1000;

function cacheGet<T>(fp: string, kind: AiKind): T | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${fp}:${kind}`);
    if (!raw) return null;
    const { t, data } = JSON.parse(raw) as { t: number; data: T };
    if (Date.now() - t > CACHE_TTL_MS) { localStorage.removeItem(`${CACHE_PREFIX}${fp}:${kind}`); return null; }
    return data;
  } catch { return null; }
}
function cacheSet(fp: string, kind: AiKind, data: unknown) {
  try { localStorage.setItem(`${CACHE_PREFIX}${fp}:${kind}`, JSON.stringify({ t: Date.now(), data })); } catch { /* 가득 참·차단: 캐시만 포기 */ }
}
export function clearAiCache() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
  } catch { /* 무시 */ }
}

/* ── 호출 ───────────────────────────────────────────── */
let runId = ''; // 시상식 한 번 = 하루 사용 1회 (서버가 이 값의 개수를 센다)
const newRunId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `r${Date.now()}${Math.random().toString(36).slice(2)}`);
async function callKind(kind: AiKind, payload: unknown, signal: AbortSignal): Promise<unknown | null> {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  signal.addEventListener('abort', onAbort);
  const timer = setTimeout(() => ctrl.abort(), 55000);
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, payload, run: runId }),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { data?: unknown };
    return j.data ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

const nonEmpty = (d: unknown) => Array.isArray(d) && d.length > 0;

/** 5가지를 동시에 호출하고, 하나가 끝날 때마다 onUpdate로 알린다. 반환값은 취소 함수. */
export function runAi(bundle: AiBundle, onUpdate: (kind: AiKind, status: AiStatus, data?: unknown) => void): () => void {
  const ctrl = new AbortController();
  runId = newRunId();
  for (const kind of AI_KINDS) {
    const payload = bundle.reqs[kind];
    if (!payload) continue;
    const cached = cacheGet<unknown>(bundle.fingerprint, kind);
    if (nonEmpty(cached)) { onUpdate(kind, 'done', cached); continue; }
    void callKind(kind, payload, ctrl.signal).then((data) => {
      if (ctrl.signal.aborted) return;
      if (nonEmpty(data)) { cacheSet(bundle.fingerprint, kind, data); onUpdate(kind, 'done', data); }
      else onUpdate(kind, 'failed');
    });
  }
  return () => ctrl.abort();
}
