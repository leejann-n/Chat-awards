import type { ChatMessage } from './parser';
import {
  AWARDS, GAP_MS, MAX_CO_WINNERS, MAX_WINS_PER_PERSON, RATE_MIN_SHARE_OF_AVG, MIN_MESSAGES_FOR_RATE,
  type AwardCtx, type AwardDef,
} from './awards';
import { blankUser, type Award, type ChatStats, type Graph, type PerUser, type RankEntry } from './model';
import { buildPersonas } from './persona';
import { pickSpeeches } from './speech';
import { REACT_WINDOW_MS, Relations } from './relations';
import { countByDay, findEvents, findQuiet, findStreak, STREAK_GAP_MS } from './story';
import { isBigramPart, isWord, tokenize } from './tokens';

export type { Award, ChatStats, RankEntry, Persona, EventDay, QuietSpell, Streak, Graph, Speech } from './model';
export { GAP_MS, MAX_CO_WINNERS } from './awards';

export interface StatsOptions {
  year?: number; // 지정하지 않으면 메시지가 가장 많은 해
  onProgress?: (fraction: number) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');
const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const dayInt = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const dayStr = (k: number) => `${Math.floor(k / 10000)}-${pad(Math.floor((k % 10000) / 100))}-${pad(k % 100)}`;

/** 파일에 들어 있는 연도별 메시지 수 (시스템 메시지 제외) */
export function yearCounts(all: ChatMessage[]): { year: number; count: number }[] {
  const m = new Map<number, number>();
  for (const x of all) if (x.type !== 'system') m.set(x.timestamp.getFullYear(), (m.get(x.timestamp.getFullYear()) ?? 0) + 1);
  return [...m].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year);
}

/** 기본 연도: 메시지가 가장 많은 해 (동수면 최근) */
export function defaultYear(years: { year: number; count: number }[]): number {
  return [...years].sort((a, b) => b.count - a.count || b.year - a.year)[0]?.year ?? new Date().getFullYear();
}

// 상 하나를 계산한다. min 미만은 제외, 같은 값이면 공동 수상, 3명을 넘게 겹치면 가릴 수 없으니 수상 없음.
function buildAward(def: AwardDef, ctx: AwardCtx): { award: Award; ranked: RankEntry[]; details: Map<string, string> } {
  const order = def.order ?? 'desc';
  const min = def.min ?? 1;
  const { values, details = new Map<string, string>() } = def.compute(ctx);
  const ranked: RankEntry[] = [...values]
    .filter(([, v]) => (order === 'desc' ? v >= min && v > 0 : true))
    .map(([sender, value]) => ({ sender, value }))
    .sort((a, b) => (order === 'desc' ? b.value - a.value : a.value - b.value) || a.sender.localeCompare(b.sender));
  const tied = def.shareable === false ? ranked.slice(0, 1) : ranked.filter((e) => e.value === ranked[0]?.value);
  const base = { id: def.id, emoji: def.emoji, title: def.title, unit: def.unit };
  if (tied.length > MAX_CO_WINNERS) return { award: { ...base, winner: null, coWinners: [], top3: [] }, ranked, details };
  const winner = ranked[0] ?? null;
  return {
    award: {
      ...base,
      winner,
      coWinners: tied.slice(1).map((e) => e.sender),
      top3: ranked.slice(0, 3),
      detail: winner ? details.get(winner.sender) : undefined,
    },
    ranked,
    details,
  };
}

// 한 사람이 상을 너무 많이 받으면, 가장 근소하게 이긴 상부터 차순위 사람에게 "특별상"으로 넘긴다.
type Built = { award: Award; ranked: RankEntry[]; details: Map<string, string>; def: AwardDef };
function spreadAwards(built: Built[]) {
  const wins = new Map<string, typeof built>();
  for (const b of built) {
    const w = b.award.winner;
    if (!w || b.award.coWinners.length || !b.def.spreadable) continue;
    wins.set(w.sender, [...(wins.get(w.sender) ?? []), b]);
  }
  const count = (name: string) =>
    built.filter((b) => b.award.winner?.sender === name).length;
  const lead = (b: Built) => {
    const [a, c] = [b.ranked[0]?.value ?? 0, b.ranked[1]?.value];
    if (c === undefined) return Infinity;
    return b.def.order === 'asc' ? (c - a) / (c || 1) : (a - c) / (a || 1);
  };
  for (const [name, list] of wins) {
    const demotable = list.filter((b) => b.ranked.length > 1).sort((x, y) => lead(x) - lead(y));
    for (const b of demotable) {
      if (count(name) <= MAX_WINS_PER_PERSON) break;
      // 3위 안의 다른 사람 중 상을 가장 적게 받은 사람에게. 그래도 몰아주는 꼴이 되면(받는 쪽이 한 개 차이로 따라붙으면) 넘기지 않는다.
      const heir = b.ranked.slice(1, 3)
        .filter((e) => e.value !== b.ranked[0].value)
        .sort((x, y) => count(x.sender) - count(y.sender))[0];
      if (!heir || count(heir.sender) + 1 >= count(name)) continue;
      const wasWins = count(name);
      const rest = b.ranked.filter((e) => e.sender !== name && e.sender !== heir.sender).slice(0, 2);
      b.award = {
        ...b.award,
        title: `${b.def.title.replace(/상$/, '')} 특별상`,
        winner: heir,
        coWinners: [],
        top3: [heir, ...rest],
        detail: b.details.get(heir.sender),
        special: `1위 ${name}님이 이미 ${wasWins}관왕이라 차순위에게 드립니다`,
      };
    }
  }
}

export function computeStats(all: ChatMessage[], opts: StatsOptions = {}): ChatStats {
  const progress = opts.onProgress ?? (() => {});
  const years = yearCounts(all);
  const year = opts.year ?? defaultYear(years);

  const msgs = all
    .filter((m) => m.type !== 'system' && m.timestamp.getFullYear() === year)
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  const n = msgs.length;

  const users: PerUser[] = [];
  const idxOf = new Map<string, number>();
  const terms: Map<string, number>[] = []; // 사람별 단어/두 단어 사용 횟수
  const senderIdx = new Int32Array(n);
  const dayKeys = new Int32Array(n);
  const rel = new Relations();

  const perMonth = new Map<string, number>();
  const heatmap = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  let totalK = 0;

  const RE_K = /ㅋ+/g;
  const RE_H = /ㅎ+/g;

  for (let i = 0; i < n; i++) {
    if (i % 4000 === 0) progress((i / Math.max(1, n)) * 0.7);
    const m = msgs[i];
    let ui = idxOf.get(m.sender);
    if (ui === undefined) {
      ui = users.length;
      idxOf.set(m.sender, ui);
      users.push(blankUser(ui, m.sender));
      terms.push(new Map());
    }
    senderIdx[i] = ui;
    const u = users[ui];
    const t = m.timestamp;
    dayKeys[i] = dayInt(t);
    u.msgs++;
    perMonth.set(monthKey(t), (perMonth.get(monthKey(t)) ?? 0) + 1);
    heatmap[t.getDay()][t.getHours()]++;
    u.hours[t.getHours()]++;
    if (t.getHours() < 5) u.dawn++;

    switch (m.type) {
      case 'text': {
        u.textCount++;
        u.textLen += [...m.text].length;
        const kRuns = m.text.match(RE_K);
        if (kRuns) for (const r of kRuns) { u.kRuns++; u.kSum += r.length; u.k += r.length; totalK += r.length; }
        const hRuns = m.text.match(RE_H);
        if (hRuns) u.hRuns += hRuns.length;
        const toks = tokenize(m.text);
        const map = terms[ui];
        for (let j = 0; j < toks.length; j++) {
          if (toks[j].length >= 2) map.set(toks[j], (map.get(toks[j]) ?? 0) + 1);
          if (j > 0 && isBigramPart(toks[j - 1]) && isBigramPart(toks[j])) {
            const bi = `${toks[j - 1]} ${toks[j]}`;
            map.set(bi, (map.get(bi) ?? 0) + 1);
          }
        }
        break;
      }
      case 'photo': u.photos++; break;
      case 'emoticon': u.emoticons++; break;
      case 'deleted': u.deleted++; break;
    }

    if (i === 0) { u.opens++; continue; }
    const prev = msgs[i - 1];
    const gap = t.getTime() - prev.timestamp.getTime();
    const pu = users[senderIdx[i - 1]];
    if (gap >= GAP_MS) {
      u.starts++; // 3시간 넘게 조용하다가 처음 말을 꺼냄
      pu.ends++; // 이전 발화자는 대화를 끝낸 사람
    } else if (pu !== u) {
      u.replySum += gap; // 3시간 미만 간격의 답장만 반영
      u.replyCount++;
    }
    if (gap >= STREAK_GAP_MS) {
      u.opens++;
    } else if (pu !== u && gap < REACT_WINDOW_MS) {
      u.responds++;
      rel.add(ui, pu.idx); // u가 pu에게 반응
    }
  }
  if (n) users[senderIdx[n - 1]].ends++; // 마지막 발화자도 대화를 끝낸 사람
  progress(0.72);

  // 월별 (첫 달 ~ 마지막 달, 빈 달은 0)
  const monthly: { month: string; count: number }[] = [];
  if (n) {
    const first = msgs[0].timestamp;
    const last = msgs[n - 1].timestamp;
    let y = first.getFullYear();
    let mo = first.getMonth();
    while (y < last.getFullYear() || (y === last.getFullYear() && mo <= last.getMonth())) {
      const key = `${y}-${pad(mo + 1)}`;
      monthly.push({ month: key, count: perMonth.get(key) ?? 0 });
      if (++mo > 11) { mo = 0; y++; }
    }
  }

  const perDay = countByDay(dayKeys);
  let busiestDay: ChatStats['busiestDay'] = null;
  for (const [k, count] of perDay) {
    if (!busiestDay || count > busiestDay.count || (count === busiestDay.count && dayStr(k) > busiestDay.date)) {
      busiestDay = { date: dayStr(k), count };
    }
  }

  // 인기 단어: 사람별 사용 횟수를 합친다
  const wordCount = new Map<string, number>();
  for (const map of terms) {
    for (const [t, c] of map) if (t.indexOf(' ') < 0 && isWord(t)) wordCount.set(t, (wordCount.get(t) ?? 0) + c);
  }
  const topWords = [...wordCount]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, 10);
  progress(0.8);

  // 상
  const avgMsgs = n / Math.max(1, users.length);
  const ctx: AwardCtx = {
    users,
    totalMessages: n,
    rel,
    minRateMsgs: Math.max(MIN_MESSAGES_FOR_RATE, Math.ceil(avgMsgs * RATE_MIN_SHARE_OF_AVG)),
  };
  const built = AWARDS.map((def) => ({ def, ...buildAward(def, ctx) }));
  spreadAwards(built);
  const awards = built.map((b) => b.award);
  progress(0.88);

  const names = users.map((u) => u.name);
  const events = findEvents(msgs, dayKeys, senderIdx, names, perDay, wordCount);
  const quiet = findQuiet(perDay);
  const streak = findStreak(msgs, senderIdx);
  const personas = buildPersonas(users, terms);
  const { speeches, candidates: speechCandidates } = pickSpeeches(msgs, awards);
  const people = [...users].sort((a, b) => b.msgs - a.msgs || a.name.localeCompare(b.name)).slice(0, 60).map((u) => ({
    name: u.name, msgs: u.msgs, k: u.k, photos: u.photos, emoticons: u.emoticons,
    avgLen: u.textCount ? Math.round(u.textLen / u.textCount) : 0, hours: u.hours,
  }));
  progress(0.97);

  const graph = buildGraph(users, rel, awards);
  progress(1);

  return {
    year,
    years,
    totalMessages: n,
    participantCount: users.length,
    participants: names,
    busiestDay,
    monthly,
    heatmap,
    topWords,
    totalK,
    awards,
    events,
    quiet,
    streak,
    graph,
    personas,
    speeches,
    speechCandidates,
    people,
  };
}

const MAX_GRAPH_NODES = 8;

function buildGraph(users: PerUser[], rel: Relations, awards: Award[]): Graph | null {
  if (users.length < 3) return null;
  const top = [...users].sort((a, b) => b.msgs - a.msgs || a.name.localeCompare(b.name)).slice(0, MAX_GRAPH_NODES);
  const edges: Graph['edges'] = [];
  for (let a = 0; a < top.length; a++) {
    for (let b = a + 1; b < top.length; b++) {
      const w = rel.get(top[a].idx, top[b].idx) + rel.get(top[b].idx, top[a].idx);
      if (w > 0) edges.push({ a, b, w });
    }
  }
  if (edges.length < 2) return null;
  const soul = awards.find((x) => x.id === 'soulmate')?.winner?.sender;
  let pair: Graph['pair'] = null;
  if (soul) {
    const [x, y] = soul.split(' & ');
    const ia = top.findIndex((u) => u.name === x), ib = top.findIndex((u) => u.name === y);
    if (ia >= 0 && ib >= 0) pair = [Math.min(ia, ib), Math.max(ia, ib)];
  }
  return {
    nodes: top.map((u) => ({ name: u.name, msgs: u.msgs })),
    edges,
    hidden: users.length - top.length,
    pair,
  };
}
