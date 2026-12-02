import type { ChatMessage } from './parser';

export const GAP_MS = 3 * 60 * 60 * 1000; // "조용하다"의 기준: 3시간
export const MIN_MESSAGES_FOR_REPLY_AWARD = 50;
export const MIN_REPLIES = 10; // 답장 번개상: 평균을 낼 만큼의 답장 수
export const MIN_MESSAGES_FOR_RATE = 10; // 비율·평균 상(새벽, 장문)은 표본이 이만큼은 있어야 한다
export const MIN_AWARD_COUNT = 3; // 횟수형 상은 최소 3건부터
export const MIN_LAUGH = 5;
export const MAX_CO_WINNERS = 3;

export interface RankEntry {
  sender: string;
  value: number;
}

export interface Award {
  id: string;
  emoji: string;
  title: string;
  unit: string; // 수치 단위 (표시용)
  winner: RankEntry | null; // 해당자가 없으면 null
  coWinners: string[]; // 같은 수치로 공동 수상한 다른 사람들 (winner 제외)
  top3: RankEntry[]; // 1~3위 (winner 포함, 공동 수상자도 순위에 들어간다)
}

export interface ChatStats {
  totalMessages: number;
  participantCount: number;
  participants: string[];
  busiestDay: { date: string; count: number } | null;
  monthly: { month: string; count: number }[];
  heatmap: number[][]; // [요일 0=일 ~ 6=토][시간 0~23]
  topWords: { word: string; count: number }[];
  totalK: number;
  awards: Award[];
}

// 많이 쓴 단어에서 제외할 2글자 불용어 (1글자 단어는 전부 제외)
const STOPWORDS = new Set([
  '진짜', '그냥', '근데', '아니', '이제', '완전', '너무', '그리고', '그래서',
  '이거', '그거', '저거', '지금', '우리', '오늘', '내일', '어제', '그럼',
  '근데', '하는', '해서', '했는', '있는', '없는', '같은', '이건', '그건',
  '아직', '다시', '정말', '제발', '일단', '혹시', '그래', '아냐', '맞아',
  '나도', '내가', '니가', '네가', '여기', '거기', '이번', '다음', '하고',
  '해도', '하면', '해야', '할까', '했어', '해봐', '하자', '가자', '있어',
  '없어', '같아', '아마', '약간', '많이', '다들', '모두', '보고', '봤어',
  '싶다', '일이', '나는', '너는', '하나', '때문', '제일', '같이', '대박', '생각', '뭘까', '미쳤다',
]);

const PARTICLES = [
  '에서', '에게', '한테', '으로', '이랑', '까지', '부터', '처럼', '보다',
  '은', '는', '이', '가', '을', '를', '에', '의', '도', '로', '와', '과', '랑', '만',
];

function stripParticle(w: string): string {
  for (const p of PARTICLES) {
    if (w.endsWith(p) && w.length - p.length >= 2) return w.slice(0, -p.length);
  }
  return w;
}

function extractWords(text: string): string[] {
  const cleaned = text.replace(/https?:\/\/\S+/g, ' ');
  const out: string[] = [];
  for (const tok of cleaned.split(/[^가-힣a-zA-Z0-9]+/)) {
    if (!tok || /^\d+$/.test(tok)) continue;
    const w = stripParticle(tok.toLowerCase());
    if (w.length < 2 || STOPWORDS.has(w)) continue;
    out.push(w);
  }
  return out;
}

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

interface PerUser {
  msgs: number;
  k: number;
  dawn: number; // 0~5시 (00:00~04:59) 메시지 수
  textCount: number;
  textLen: number;
  photos: number;
  emoticons: number;
  deleted: number;
  starts: number;
  ends: number;
  replySum: number; // ms
  replyCount: number;
}

const blank = (): PerUser => ({
  msgs: 0, k: 0, dawn: 0, textCount: 0, textLen: 0, photos: 0, emoticons: 0,
  deleted: 0, starts: 0, ends: 0, replySum: 0, replyCount: 0,
});

function rank(
  map: Map<string, number>,
  order: 'desc' | 'asc' = 'desc',
): RankEntry[] {
  const list = [...map].map(([sender, value]) => ({ sender, value }));
  const filtered = order === 'desc' ? list.filter((e) => e.value > 0) : list;
  filtered.sort((a, b) =>
    (order === 'desc' ? b.value - a.value : a.value - b.value) || a.sender.localeCompare(b.sender),
  );
  return filtered; // 전체 순위 (동점 판정을 위해 자르지 않는다)
}

const round = (n: number, digits = 1) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function computeStats(all: ChatMessage[]): ChatStats {
  const msgs = all
    .filter((m) => m.type !== 'system')
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  const users = new Map<string, PerUser>();
  const user = (name: string) => {
    let u = users.get(name);
    if (!u) users.set(name, (u = blank()));
    return u;
  };

  const perDay = new Map<string, number>();
  const perMonth = new Map<string, number>();
  const heatmap = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const wordCount = new Map<string, number>();
  let totalK = 0;

  msgs.forEach((m, i) => {
    const u = user(m.sender);
    const t = m.timestamp;
    u.msgs++;
    perDay.set(dayKey(t), (perDay.get(dayKey(t)) ?? 0) + 1);
    perMonth.set(monthKey(t), (perMonth.get(monthKey(t)) ?? 0) + 1);
    heatmap[t.getDay()][t.getHours()]++;
    if (t.getHours() < 5) u.dawn++;

    switch (m.type) {
      case 'text': {
        u.textCount++;
        u.textLen += [...m.text].length;
        const k = (m.text.match(/ㅋ/g) ?? []).length;
        u.k += k;
        totalK += k;
        for (const w of extractWords(m.text)) {
          wordCount.set(w, (wordCount.get(w) ?? 0) + 1);
        }
        break;
      }
      case 'photo': u.photos++; break;
      case 'emoticon': u.emoticons++; break;
      case 'deleted': u.deleted++; break;
    }

    if (i > 0) {
      const prev = msgs[i - 1];
      const gap = t.getTime() - prev.timestamp.getTime();
      if (gap >= GAP_MS) {
        u.starts++; // 3시간 넘게 조용하다가 처음 말을 꺼냄
        user(prev.sender).ends++; // 이전 발화자는 대화를 끝낸 사람
      } else if (prev.sender !== m.sender) {
        u.replySum += gap; // 3시간 미만 간격의 답장만 반영
        u.replyCount++;
      }
    }
  });

  // 월별 (첫 달 ~ 마지막 달, 빈 달은 0)
  const monthly: { month: string; count: number }[] = [];
  if (msgs.length) {
    const first = msgs[0].timestamp;
    const last = msgs[msgs.length - 1].timestamp;
    let y = first.getFullYear();
    let mo = first.getMonth();
    while (y < last.getFullYear() || (y === last.getFullYear() && mo <= last.getMonth())) {
      const key = `${y}-${pad(mo + 1)}`;
      monthly.push({ month: key, count: perMonth.get(key) ?? 0 });
      if (++mo > 11) { mo = 0; y++; }
    }
  }

  let busiestDay: ChatStats['busiestDay'] = null;
  for (const [date, count] of perDay) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
  }

  const topWords = [...wordCount]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, 10);

  const by = (f: (u: PerUser, name: string) => number | null) => {
    const m = new Map<string, number>();
    for (const [name, u] of users) {
      const v = f(u, name);
      if (v !== null) m.set(name, v);
    }
    return m;
  };

  // min: 이 값 미만이면 수상 대상에서 뺀다 (1건짜리 상이 나오지 않도록)
  const award = (
    id: string, emoji: string, title: string, unit: string,
    map: Map<string, number>, order: 'desc' | 'asc' = 'desc', min = 1,
  ): Award => {
    const eligible = new Map([...map].filter(([, v]) => (order === 'desc' ? v >= min : true)));
    const ranked = rank(eligible, order);
    const tied = ranked.filter((e) => e.value === ranked[0]?.value);
    // 공동 수상은 3명까지. 그보다 많이 겹치면 가릴 수 없으니 상을 주지 않는다.
    if (tied.length > MAX_CO_WINNERS) {
      return { id, emoji, title, unit, winner: null, coWinners: [], top3: [] };
    }
    return {
      id, emoji, title, unit,
      winner: ranked[0] ?? null,
      coWinners: tied.slice(1).map((e) => e.sender),
      top3: ranked.slice(0, 3),
    };
  };

  const rate = (u: PerUser) => (u.msgs >= MIN_MESSAGES_FOR_RATE && u.dawn >= MIN_AWARD_COUNT ? round((u.dawn / u.msgs) * 100) : null);
  const avgLen = (u: PerUser) => (u.textCount >= MIN_MESSAGES_FOR_RATE ? round(u.textLen / u.textCount) : null);

  const awards: Award[] = [
    award('chatter', '🎤', '수다왕상', '개', by((u) => u.msgs)),
    award('laugh', '😂', '웃음 제조기상', '개', by((u) => u.k), 'desc', MIN_LAUGH),
    award('dawn', '🌙', '새벽 철학자상', '%', by(rate)),
    award('longform', '📜', '장문 작가상', '자', by(avgLen)),
    award('paparazzi', '📸', '파파라치상', '장', by((u) => u.photos), 'desc', MIN_AWARD_COUNT),
    award('emoticon', '🎨', '이모티콘 부자상', '개', by((u) => u.emoticons), 'desc', MIN_AWARD_COUNT),
    award('starter', '🔔', '대화 시동꾼상', '회', by((u) => u.starts), 'desc', MIN_AWARD_COUNT),
    award('closer', '🧊', '분위기 종결자상', '회', by((u) => u.ends), 'desc', MIN_AWARD_COUNT),
    award('fastReply', '⚡', '답장 번개상', '초',
      by((u) =>
        u.msgs >= MIN_MESSAGES_FOR_REPLY_AWARD && u.replyCount >= MIN_REPLIES
          ? round(u.replySum / u.replyCount / 1000)
          : null),
      'asc'),
    award('eraser', '🗑️', '증거인멸상', '개', by((u) => u.deleted), 'desc', MIN_AWARD_COUNT),
  ];

  return {
    totalMessages: msgs.length,
    participantCount: users.size,
    participants: [...users.keys()],
    busiestDay,
    monthly,
    heatmap,
    topWords,
    totalK,
    awards,
  };
}
