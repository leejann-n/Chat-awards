// 개인의 개성: 말버릇(TF-IDF) · 웃음 스타일 · 활동 시간대 · 말 걸기 vs 받아치기
import type { Persona, PerUser } from './model';
import { isBigramPart, isPhraseToken } from './tokens';

export const MAX_PERSONAS = 5;
const MIN_PERSONA_MSGS = 30;
const MIN_PHRASE_COUNT = 4;
const MIN_LAUGH_RUNS = 10;
const MIN_INITIATIVE_TURNS = 20;

/**
 * 말버릇: 사람별로 "방 평균보다 유독 자주 쓰는" 단어/두 단어 표현.
 * 점수 = tf × idf. tf = 그 사람의 (표현을 쓴 횟수 / 텍스트 메시지 수), idf = ln(1 + 전체 인원 / 그 표현을 2번 이상 쓴 인원).
 * 거기에 "그 표현 전체 사용량의 대부분이 이 사람 것"일 때만 인정한다(share 조건).
 */
export function buildPersonas(users: PerUser[], terms: Map<string, number>[]): Persona[] {
  const U = users.length;
  const global = new Map<string, number>();
  const df = new Map<string, number>();
  for (const m of terms) {
    for (const [t, c] of m) {
      global.set(t, (global.get(t) ?? 0) + c);
      if (c >= 2) df.set(t, (df.get(t) ?? 0) + 1);
    }
  }

  const room = users.reduce(
    (a, u) => ({ opens: a.opens + u.opens, turns: a.turns + u.opens + u.responds }),
    { opens: 0, turns: 0 },
  );
  const roomOpenRate = room.turns ? room.opens / room.turns : 0.5;
  const minShare = U >= 3 ? 0.45 : 0.6;

  const top = [...users]
    .filter((u) => u.msgs >= MIN_PERSONA_MSGS)
    .sort((a, b) => b.msgs - a.msgs || a.name.localeCompare(b.name))
    .slice(0, MAX_PERSONAS);

  return top.map((u) => {
    const map = terms[u.idx];
    const minC = Math.max(MIN_PHRASE_COUNT, Math.ceil(u.textCount * 0.004));
    const cands: { term: string; score: number }[] = [];
    for (const [term, c] of map) {
      if (c < minC) continue;
      const sp = term.indexOf(' ');
      if (sp < 0) {
        if (!isPhraseToken(term)) continue;
      } else {
        const a = term.slice(0, sp), b = term.slice(sp + 1);
        if (!isBigramPart(a) || !isBigramPart(b) || term.length - 1 < 3) continue;
      }
      const g = global.get(term) ?? c;
      if (c / g < minShare) continue;
      const idf = Math.log(1 + U / (df.get(term) ?? 1));
      cands.push({ term, score: (c / Math.max(1, u.textCount)) * idf });
    }
    cands.sort((a, b) => b.score - a.score || a.term.localeCompare(b.term));
    const picked: string[] = [];
    for (const { term } of cands) {
      const parts = term.split(' ');
      // "아 근데"와 "근데"처럼 겹치는 표현은 점수가 높은 쪽만
      if (picked.some((p) => p.split(' ').some((x) => parts.includes(x)))) continue;
      picked.push(term);
      if (picked.length === 3) break;
    }
    return {
      name: u.name,
      msgs: u.msgs,
      phrases: picked,
      laugh: laughStyle(u),
      hours: u.hours,
      chrono: chrono(u),
      initiative: initiative(u, roomOpenRate),
    };
  });
}

function laughStyle(u: PerUser): Persona['laugh'] {
  const avgK = u.kRuns ? Math.round((u.kSum / u.kRuns) * 10) / 10 : 0;
  const base = { avgK, kRuns: u.kRuns, hRuns: u.hRuns };
  if (u.kRuns + u.hRuns < MIN_LAUGH_RUNS) {
    return { ...base, style: '포커페이스', desc: '웃음 표현이 거의 없는 무표정파' };
  }
  if (u.hRuns >= u.kRuns * 0.6 && u.hRuns >= MIN_LAUGH_RUNS) {
    return { ...base, style: '온건파', desc: 'ㅎㅎ로 점잖게 웃는 편' };
  }
  if (avgK >= 5) return { ...base, style: '폭주형', desc: `한번 터지면 평균 ㅋ ${avgK}개` };
  if (avgK <= 2.4) return { ...base, style: '단타형', desc: `평균 ㅋ ${avgK}개, 짧고 굵게` };
  return { ...base, style: '정석형', desc: `평균 ㅋ ${avgK}개, 딱 적당하게` };
}

function chrono(u: PerUser): Persona['chrono'] {
  const total = u.hours.reduce((s, x) => s + x, 0) || 1;
  const sum = (a: number, b: number) => u.hours.slice(a, b).reduce((s, x) => s + x, 0) / total;
  const win = { dawn: sum(0, 6), morning: sum(6, 12), day: sum(12, 18), evening: sum(18, 24) };
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  if (win.dawn >= 0.08) return { label: '새벽형', desc: `새벽 0~6시에 ${pct(win.dawn)}` };
  const best = (Object.entries(win) as [keyof typeof win, number][])
    .filter(([k]) => k !== 'dawn')
    .sort((a, b) => b[1] - a[1])[0];
  const label = { morning: '아침형', day: '낮형', evening: '저녁형' } as const;
  const range = { morning: '오전 6~12시', day: '낮 12~18시', evening: '저녁 6시~자정' } as const;
  const k = best[0] as 'morning' | 'day' | 'evening';
  return { label: label[k], desc: `${range[k]}에 ${pct(best[1])}` };
}

function initiative(u: PerUser, roomOpenRate: number): Persona['initiative'] {
  const turns = u.opens + u.responds;
  if (turns < MIN_INITIATIVE_TURNS) return null;
  const rate = u.opens / turns;
  const label = rate >= roomOpenRate * 1.4 ? '말 거는 사람' : rate <= roomOpenRate * 0.6 ? '받아치는 사람' : '균형형';
  const desc =
    label === '말 거는 사람' ? '대화는 이 사람이 먼저 엽니다'
    : label === '받아치는 사람' ? '누가 말하면 바로 받아칩니다'
    : '열기도, 받기도 고르게 합니다';
  return { label, desc, openPct: Math.round(rate * 100), respondPct: Math.round((1 - rate) * 100) };
}
