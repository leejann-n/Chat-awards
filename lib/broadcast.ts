// 방송 구성에 필요한 파생 데이터: 후보 소개 자막 · 대상 점수 · 엔딩 크레딧 · 방 이름
import { AWARDS, AWARD_BY_ID } from './awards';
import type { Award, ChatStats } from './model';

export const MAX_CANDIDATES = 8; // 후보 입장에 세울 최대 인원
export const MAX_CREDITS = 30; // 엔딩 크레딧에 올릴 최대 인원

/** 입력한 단톡방 이름 → "대학 동기방". 비었으면 "단톡방" */
export function roomLabel(name: string): string {
  const n = name.trim().replace(/\s+/g, ' ');
  if (!n) return '단톡방';
  return n.endsWith('방') ? n : `${n}방`;
}

const SPECIAL_FROM = /^1위 (.+)님이/;
const PAIR_SPLIT = /\s[&→]\s/;
/** 상 수상자 문자열("A", "A & B", "A → B")에서 사람 이름들 */
const namesOf = (sender: string) => sender.split(PAIR_SPLIT);

/** 이 사람이 받은 상 (수상자 · 공동 수상자 · 관계 상의 두 사람) */
export function awardsWonBy(stats: ChatStats, name: string): Award[] {
  return stats.awards.filter((a) => {
    if (!a.winner) return false;
    return [a.winner.sender, ...a.coWinners].some((s) => namesOf(s).includes(name));
  });
}

/* ── 후보 입장 ──────────────────────────── */

export interface Candidate { name: string; epithet: string; msgs: number }

export function epithetFor(stats: ChatStats, name: string): string {
  // 1) 받은 상의 별명 (상 정의 순서대로, 관계 상은 제외)
  for (const def of AWARDS) {
    const a = stats.awards.find((x) => x.id === def.id);
    if (!a?.winner || !def.spreadable) continue;
    if ([a.winner.sender, ...a.coWinners].includes(name)) return def.epithet;
  }
  // 2) 개성 카드 기준
  const p = stats.personas.find((x) => x.name === name);
  if (p) {
    if (p.initiative?.label === '말 거는 사람') return '대화의 시동을 거는 사람';
    if (p.initiative?.label === '받아치는 사람') return '받아치기의 달인';
    if (p.laugh.style === '폭주형') return 'ㅋ 폭주 기관차';
    if (p.laugh.style === '단타형') return 'ㅋ 한 방 장인';
    if (p.laugh.style === '온건파') return 'ㅎㅎ 온건파';
    if (p.chrono.label === '새벽형') return '새벽 감성 충전 중';
    if (p.chrono.label === '아침형') return '일찍 일어나는 새';
    if (p.chrono.label === '저녁형') return '저녁의 수다꾼';
    if (p.laugh.style === '포커페이스') return '웃음을 아끼는 포커페이스';
  }
  return '숨은 실력자';
}

export function candidatesFor(stats: ChatStats): { list: Candidate[]; more: number } {
  const top = stats.people.slice(0, MAX_CANDIDATES);
  return {
    list: top.map((p) => ({ name: p.name, msgs: p.msgs, epithet: epithetFor(stats, p.name) })),
    more: Math.max(0, stats.participantCount - top.length),
  };
}

/* ── 대상 ───────────────────────────────── */

export interface GrandNominee { name: string; score: number; wins: string[] }

/**
 * 대상 = 받은 상 점수 합산. 1위·공동 수상 3점, 2위 2점, 3위 1점.
 * 관계 상은 두 사람 모두 3점(짝사랑은 반응한 쪽 3점·받은 쪽 1점), 특별상으로 넘겨준 원래 1위는 2점.
 */
export function grandPrize(stats: ChatStats): { nominees: GrandNominee[]; winner: GrandNominee } | null {
  const score = new Map<string, number>();
  const wins = new Map<string, string[]>();
  const add = (name: string, pts: number) => score.set(name, (score.get(name) ?? 0) + pts);
  const win = (name: string, title: string) => wins.set(name, [...(wins.get(name) ?? []), title]);

  for (const a of stats.awards) {
    if (!a.winner) continue;
    const def = AWARD_BY_ID.get(a.id);
    const winners = [a.winner.sender, ...a.coWinners];
    if (a.id === 'crush') {
      const [x, y] = namesOf(a.winner.sender);
      add(x, 3); add(y, 1); win(x, a.title);
      continue;
    }
    for (const w of winners) for (const n of namesOf(w)) { add(n, 3); win(n, a.title); }
    if (def?.spreadable || a.id === 'insa') {
      a.top3.forEach((e, i) => {
        if (!winners.includes(e.sender) && i > 0) add(e.sender, 3 - i);
      });
    }
    const from = a.special ? SPECIAL_FROM.exec(a.special)?.[1] : undefined;
    if (from) add(from, 2);
  }

  const msgsOf = new Map(stats.people.map((p) => [p.name, p.msgs]));
  const nominees = [...score]
    .map(([name, s]) => ({ name, score: s, wins: wins.get(name) ?? [] }))
    .sort((a, b) => b.score - a.score || (msgsOf.get(b.name) ?? 0) - (msgsOf.get(a.name) ?? 0) || a.name.localeCompare(b.name))
    .slice(0, 3);
  if (!nominees.length || nominees[0].score <= 0) return null;
  return { nominees, winner: nominees[0] };
}

/* ── 엔딩 크레딧 ─────────────────────────── */

export interface CreditRow { name: string; msgs: number; honors: string[] }

export function creditsFor(stats: ChatStats, grandWinner?: string): { rows: CreditRow[]; more: number } {
  const top = stats.people.slice(0, MAX_CREDITS);
  return {
    rows: top.map((p) => ({
      name: p.name,
      msgs: p.msgs,
      honors: [...(p.name === grandWinner ? ['대상'] : []), ...awardsWonBy(stats, p.name).map((a) => a.title)],
    })),
    more: Math.max(0, stats.participantCount - top.length),
  };
}

/** 수상 소감: 그 사람이 받은 상 중 소감이 있는 첫 번째 */
export function speechFor(stats: ChatStats, name: string) {
  for (const a of awardsWonBy(stats, name)) {
    const s = stats.speeches[a.id];
    if (s) return { ...s, award: a.title };
  }
  return null;
}
