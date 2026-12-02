// "나만의 결산": 한 사람이 받은 상과 기록만 추려 모은다.
import type { Award, ChatStats, Persona, PersonSummary } from './model';

const PAIR = /\s[&→]\s/;
const involves = (sender: string, name: string) => sender === name || sender.split(PAIR).includes(name);

export interface MyAward {
  id: string;
  emoji: string;
  title: string;
  label: string; // "서연 & 민준"처럼 보여줄 수상자 표기 (본인 포함)
  value: number;
  unit: string;
  rank: number; // 1 = 수상
  won: boolean;
}

export interface Me {
  name: string;
  summary: PersonSummary;
  rank: number; // 메시지 수 순위
  of: number; // 전체 참가자 수
  sharePct: number;
  peakHour: number;
  dawnPct: number;
  wins: MyAward[];
  near: MyAward[]; // 2~3위 기록
  persona: Persona | null;
}

function myEntries(a: Award, name: string): MyAward[] {
  const winners = a.winner ? [a.winner.sender, ...a.coWinners] : [];
  const won = winners.some((s) => involves(s, name));
  const idx = a.top3.findIndex((e) => involves(e.sender, name));
  if (!won && idx < 0) return [];
  const entry = idx >= 0 ? a.top3[idx] : a.winner!;
  return [{
    id: a.id, emoji: a.emoji, title: a.title, label: entry.sender, value: entry.value, unit: a.unit,
    rank: won ? 1 : idx + 1, won,
  }];
}

export function meFor(stats: ChatStats, name: string): Me | null {
  const i = stats.people.findIndex((p) => p.name === name);
  if (i < 0) return null;
  const summary = stats.people[i];
  const all = stats.awards.flatMap((a) => myEntries(a, name));
  const peak = summary.hours.indexOf(Math.max(...summary.hours));
  const total = summary.hours.reduce((x, y) => x + y, 0) || 1;
  const dawn = summary.hours.slice(0, 5).reduce((x, y) => x + y, 0);
  return {
    name,
    summary,
    rank: i + 1,
    of: stats.participantCount,
    sharePct: Math.round((summary.msgs / Math.max(1, stats.totalMessages)) * 1000) / 10,
    peakHour: peak,
    dawnPct: Math.round((dawn / total) * 100),
    wins: all.filter((x) => x.won),
    near: all.filter((x) => !x.won).sort((a, b) => a.rank - b.rank),
    persona: stats.personas.find((p) => p.name === name) ?? null,
  };
}

export function hourPhrase(h: number) {
  if (h === 0) return '자정';
  if (h < 6) return `새벽 ${h}시`;
  if (h < 12) return `오전 ${h}시`;
  if (h === 12) return '낮 12시';
  if (h < 18) return `오후 ${h - 12}시`;
  return `밤 ${h - 12}시`;
}
