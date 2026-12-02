// 수상 소감: 수상자의 실제 메시지 중 그 상과 어울리는 한 줄을 고른다. (예: 새벽 철학자상 → 새벽 3시에 보낸 메시지)
import type { ChatMessage } from './parser';
import type { Award, Speech } from './model';
import { GAP_MS } from './awards';

const MIN_LEN = 6;
const MAX_LEN = 90;
const RE_URL = /https?:\/\//;

interface Rule {
  awardId: string;
  partner?: string; // 관계 상: 반응 상대
  score: (i: number) => { score: number; note: string } | null;
}

const cp = (s: string) => [...s].length;
const md = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일`;

function readable(text: string): boolean {
  const n = cp(text);
  if (n < MIN_LEN || n > MAX_LEN || RE_URL.test(text) || text.includes('\n')) return false;
  const words = (text.match(/[가-힣a-zA-Z0-9]/g) ?? []).length;
  return words / n >= 0.5; // "ㅋㅋㅋㅋ"나 기호만 있는 메시지는 소감으로 부적절
}

export const SPEECH_CANDIDATES = 8;

export function pickSpeeches(msgs: ChatMessage[], awards: Award[]): { speeches: Record<string, Speech>; candidates: Record<string, Speech[]> } {
  const rules = new Map<string, Rule[]>(); // 화자 이름 → 적용할 규칙
  const addRule = (speaker: string, r: Rule) => rules.set(speaker, [...(rules.get(speaker) ?? []), r]);
  const gapPrev = (i: number) => (i > 0 ? msgs[i].timestamp.getTime() - msgs[i - 1].timestamp.getTime() : Infinity);
  const gapNext = (i: number) => (i + 1 < msgs.length ? msgs[i + 1].timestamp.getTime() - msgs[i].timestamp.getTime() : Infinity);
  const general = (i: number) => -Math.abs(cp(msgs[i].text) - 18) * 0.01;
  const repliesTo = (i: number, partner: string | null, maxMs: number) =>
    i > 0 && msgs[i - 1].sender !== msgs[i].sender && (partner === null || msgs[i - 1].sender === partner) && gapPrev(i) <= maxMs;

  for (const a of awards) {
    const w = a.winner;
    if (!w) continue;
    const id = a.id;
    switch (id) {
      case 'laugh':
        addRule(w.sender, { awardId: id, score: (i) => {
          const m = msgs[i];
          const k = (m.text.match(/ㅋ/g) ?? []).length;
          return k >= 3 && cp(m.text) <= 60 && !RE_URL.test(m.text) ? { score: Math.min(k, 40), note: 'ㅋ이 가장 아낌없이 쓰인 메시지' } : null;
        } });
        break;
      case 'dawn':
        addRule(w.sender, { awardId: id, score: (i) => {
          const d = msgs[i].timestamp;
          if (d.getHours() >= 5 || !readable(msgs[i].text)) return null;
          const mins = d.getHours() * 60 + d.getMinutes();
          const clock = d.getHours() === 0 ? `자정 넘어 0시 ${d.getMinutes()}분` : `새벽 ${d.getHours()}시 ${d.getMinutes()}분`;
          return { score: 1000 - Math.abs(mins - 180), note: `${md(d)} ${clock}에 보낸 메시지` };
        } });
        break;
      case 'longform':
        addRule(w.sender, { awardId: id, score: (i) => (readable(msgs[i].text) ? { score: cp(msgs[i].text), note: '길게 쓰는 사람의 긴 메시지 중 하나' } : null) });
        break;
      case 'paparazzi':
      case 'emoticon':
        addRule(w.sender, { awardId: id, score: (i) => {
          const p = msgs[i - 1];
          const t = id === 'paparazzi' ? 'photo' : 'emoticon';
          if (!readable(msgs[i].text)) return null;
          const hit = i > 0 && p.sender === msgs[i].sender && p.type === t && gapPrev(i) < 90_000;
          return { score: (hit ? 100 : 0) + general(i), note: hit ? (id === 'paparazzi' ? '사진을 올리고 바로 덧붙인 말' : '이모티콘 뒤에 덧붙인 말') : '올해의 한마디' };
        } });
        break;
      case 'starter':
        addRule(w.sender, { awardId: id, score: (i) => (gapPrev(i) >= GAP_MS && readable(msgs[i].text)
          ? { score: 100 + general(i), note: `${md(msgs[i].timestamp)}, 조용한 방에서 먼저 꺼낸 말` } : null) });
        break;
      case 'closer':
        addRule(w.sender, { awardId: id, score: (i) => (gapNext(i) >= GAP_MS && readable(msgs[i].text)
          ? { score: 100 + general(i), note: `${md(msgs[i].timestamp)}, 이 말 뒤로 방이 고요해졌습니다` } : null) });
        break;
      case 'fastReply':
        addRule(w.sender, { awardId: id, score: (i) => (repliesTo(i, null, 20_000) && readable(msgs[i].text)
          ? { score: 100 - gapPrev(i) / 1000 + general(i), note: `${Math.max(1, Math.round(gapPrev(i) / 1000))}초 만에 보낸 답장` } : null) });
        break;
      case 'soulmate': {
        const [x, y] = w.sender.split(' & ');
        for (const [me, other] of [[x, y], [y, x]]) {
          addRule(me, { awardId: id, partner: other, score: (i) => (repliesTo(i, other, 60_000) && readable(msgs[i].text)
            ? { score: 100 + general(i), note: `${other}님에게 바로 건넨 답장` } : null) });
        }
        break;
      }
      case 'crush': {
        const [x, y] = w.sender.split(' → ');
        addRule(x, { awardId: id, partner: y, score: (i) => (repliesTo(i, y, 60_000) && readable(msgs[i].text)
          ? { score: 100 + general(i), note: `${y}님에게 보낸 반응` } : null) });
        break;
      }
      case 'insa':
        addRule(w.sender, { awardId: id, score: (i) => (i + 1 < msgs.length && msgs[i + 1].sender !== msgs[i].sender && gapNext(i) <= 60_000 && readable(msgs[i].text)
          ? { score: 100 + general(i), note: '바로 반응이 달린 말' } : null) });
        break;
      default: // 수다왕 · 증거인멸 등: 평범한 한마디
        addRule(w.sender, { awardId: id, score: (i) => (readable(msgs[i].text) ? { score: general(i), note: '올해의 한마디' } : null) });
    }
  }

  // 상마다 점수 높은 순으로 후보를 모은다. 1위가 기본 소감, 후보 전체는 AI가 고를 때 쓴다.
  const pool = new Map<string, { score: number; text: string; note: string }[]>();
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    if (m.type !== 'text') continue;
    const list = rules.get(m.sender);
    if (!list) continue;
    for (const r of list) {
      const s = r.score(i);
      if (!s) continue;
      const arr = pool.get(r.awardId) ?? [];
      arr.push({ ...s, text: m.text.trim() });
      pool.set(r.awardId, arr);
    }
  }

  const speeches: Record<string, Speech> = {};
  const candidates: Record<string, Speech[]> = {};
  for (const [id, arr] of pool) {
    arr.sort((a, b) => b.score - a.score);
    const seen = new Set<string>();
    const top = arr.filter((x) => (seen.has(x.text) ? false : (seen.add(x.text), true))).slice(0, SPEECH_CANDIDATES);
    candidates[id] = top.map(({ text, note }) => ({ text, note }));
    speeches[id] = candidates[id][0];
  }
  return { speeches, candidates };
}
