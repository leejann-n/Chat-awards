// AI 심사(명대사 · 개인 칭호): 클라이언트가 추린 일부 데이터만 /api/awards 로 보낸다.
import type { ChatMessage } from './parser';
import type { ChatStats } from './stats';

export const AI_MAX_PEOPLE = 6;
export const AI_SAMPLE_PER_PERSON = 40;
export const AI_MIN_LEN = 10;
export const AI_MAX_MSG_CHARS = 120;

export interface AiRequest {
  summary: {
    totalMessages: number;
    participantCount: number;
    totalK: number;
    busiestDay: string | null;
  };
  people: {
    name: string;
    messageCount: number;
    awards: string[]; // 예: "수다왕상 1위 (1,605개)"
    messages: string[]; // 길이 10자 이상 메시지 중 무작위 최대 40개
  }[];
}

export interface AiQuote { sender: string; text: string; comment: string }
export interface AiTitle { sender: string; title: string; description: string }
export interface AiResult { quotes: AiQuote[]; titles: AiTitle[] }

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildAiRequest(all: ChatMessage[], stats: ChatStats): AiRequest {
  const texts = new Map<string, string[]>();
  const counts = new Map<string, number>();
  for (const m of all) {
    if (m.type === 'system') continue;
    counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1);
    if (m.type === 'text' && [...m.text.trim()].length >= AI_MIN_LEN) {
      const list = texts.get(m.sender) ?? [];
      list.push(m.text.trim().slice(0, AI_MAX_MSG_CHARS));
      texts.set(m.sender, list);
    }
  }

  const names = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, AI_MAX_PEOPLE)
    .map(([n]) => n);

  const people = names.map((name) => ({
    name,
    messageCount: counts.get(name) ?? 0,
    awards: stats.awards.flatMap((a) => {
      const i = a.top3.findIndex((e) => e.sender === name);
      return i < 0 ? [] : [`${a.title} ${i + 1}위 (${a.top3[i].value}${a.unit})`];
    }),
    messages: shuffle(texts.get(name) ?? []).slice(0, AI_SAMPLE_PER_PERSON),
  }));

  return {
    summary: {
      totalMessages: stats.totalMessages,
      participantCount: stats.participantCount,
      totalK: stats.totalK,
      busiestDay: stats.busiestDay?.date ?? null,
    },
    people,
  };
}

// 실패(키 없음, 네트워크, 시간 초과 등)는 모두 null — 호출한 쪽에서 AI 카드만 조용히 뺀다.
export async function fetchAiResult(req: AiRequest, timeoutMs = 25000): Promise<AiResult | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch('/api/awards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AiResult;
    if (!Array.isArray(data.quotes) || !Array.isArray(data.titles)) return null;
    return data.quotes.length || data.titles.length ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
