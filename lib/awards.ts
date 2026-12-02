// 상 레지스트리: 상 하나 = 이 파일의 객체 하나. 계산 · 문구 · 연출 테마가 한곳에 있다.
// 새 상을 추가하려면 AWARDS 배열에 객체를 하나 넣으면 된다 (stats / 카드 / 영수증이 자동으로 따라온다).
import type { PerUser } from './model';
import type { Relations } from './relations';

export const GAP_MS = 3 * 60 * 60 * 1000; // "조용하다"의 기준: 3시간
export const MIN_MESSAGES_FOR_REPLY_AWARD = 50;
export const MIN_REPLIES = 10; // 답장 번개상: 평균을 낼 만큼의 답장 수
export const MIN_MESSAGES_FOR_RATE = 10; // 비율·평균 상(새벽, 장문)은 표본이 이만큼은 있어야 한다
export const RATE_MIN_SHARE_OF_AVG = 0.3; // 그리고 방 평균 메시지 수의 30% 이상
export const MIN_AWARD_COUNT = 3; // 횟수형 상은 최소 3건부터
export const MIN_LAUGH = 5;
export const MAX_CO_WINNERS = 3;
export const MAX_WINS_PER_PERSON = 2; // 3개째부터는 차순위 사람에게 "특별상"으로 넘긴다
export const MIN_PAIR_MUTUAL = 8; // 단짝: 양방향 모두 이 횟수 이상
export const MIN_ONESIDED = 15; // 짝사랑: 한쪽 반응이 이 횟수 이상
export const MIN_INSA_RECEIVED = 20; // 인싸: 받은 반응 총합 최소
export const MIN_INSA_PEOPLE = 3; // 인싸: 서로 다른 반응자 최소

export interface AwardCtx {
  users: PerUser[];
  totalMessages: number;
  rel: Relations;
  /** 비율·평균 상에 필요한 최소 메시지 수 = max(10, 방 평균의 30%) */
  minRateMsgs: number;
}

export interface AwardTheme {
  spot: string; // 스포트라이트 색 (rgb 3개 숫자)
  glow: string; // 바닥 빛 색 (rgb 3개 숫자)
  anim: 'slam' | 'drop' | 'zoom' | 'flip' | 'blur';
  watermark: string; // 배경에 크게 깔리는 장식 이모지
}

export interface AwardOutcome {
  values: Map<string, number>;
  details?: Map<string, string>;
}

export interface AwardDef {
  id: string;
  emoji: string;
  title: string;
  unit: string;
  crit: string;
  /** 입장 자막에 쓰는 한 줄 칭호 (이 상을 받은 사람의 별명) */
  epithet: string;
  toast: (name: string, value: string) => string;
  theme: AwardTheme;
  order?: 'desc' | 'asc';
  min?: number;
  /** 동점일 때 공동 수상을 허용하는가 (관계 상은 한 쌍/한 명으로 정리) */
  shareable?: boolean;
  /** 한 사람에게 몰렸을 때 차순위에게 넘길 수 있는 상인가 (관계 상은 불가) */
  spreadable: boolean;
  compute: (c: AwardCtx) => AwardOutcome;
}

const by = (users: PerUser[], f: (u: PerUser) => number | null): AwardOutcome => {
  const values = new Map<string, number>();
  for (const u of users) {
    const v = f(u);
    if (v !== null) values.set(u.name, v);
  }
  return { values };
};
const round = (n: number, digits = 1) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export const AWARDS: AwardDef[] = [
  {
    epithet: '침묵을 모르는 입',
    id: 'chatter', emoji: '🎤', title: '수다왕상', unit: '개', spreadable: true,
    crit: '올해 가장 많은 메시지를 보낸 분께 드립니다',
    toast: (n, v) => `${v}의 발언. 이 방에 침묵이 없었던 이유는 ${n}님이었습니다.`,
    theme: { spot: '255 240 190', glow: '244 222 157', anim: 'slam', watermark: '🎤' },
    compute: (c) => by(c.users, (u) => u.msgs),
  },
  {
    epithet: '웃음 발전소',
    id: 'laugh', emoji: '😂', title: '웃음 제조기상', unit: '개', spreadable: true, min: MIN_LAUGH,
    crit: 'ㅋ을 가장 아낌없이 쓴 분께 드립니다',
    toast: (n, v) => `${v}의 ㅋ으로 이 방의 평균 기온을 올렸습니다. ${n}님의 ㅋ 키는 은퇴를 요청했습니다.`,
    theme: { spot: '255 214 150', glow: '255 170 90', anim: 'zoom', watermark: 'ㅋㅋ' },
    compute: (c) => by(c.users, (u) => u.k),
  },
  {
    epithet: '새벽을 지키는 철학자',
    id: 'dawn', emoji: '🌙', title: '새벽 철학자상', unit: '%', spreadable: true,
    crit: '새벽 0시~5시에 가장 깨어 있던 분께 드립니다',
    toast: (n, v) => `모두가 잠든 시간, 혼자 인생을 고민한 ${n}님. 메시지의 ${v}가 새벽에 쓰였습니다.`,
    theme: { spot: '170 190 255', glow: '110 140 230', anim: 'blur', watermark: '🌙' },
    compute: (c) =>
      by(c.users, (u) =>
        u.msgs >= c.minRateMsgs && u.dawn >= MIN_AWARD_COUNT ? round((u.dawn / u.msgs) * 100) : null),
  },
  {
    epithet: '스크롤의 지배자',
    id: 'longform', emoji: '📜', title: '장문 작가상', unit: '자', spreadable: true,
    crit: '메시지 한 통이 가장 길었던 분께 드립니다',
    toast: (n, v) => `한 번에 평균 ${v}. 읽는 쪽의 스크롤 근육은 ${n}님 덕분에 단련되었습니다.`,
    theme: { spot: '255 235 200', glow: '230 190 120', anim: 'flip', watermark: '📜' },
    compute: (c) => by(c.users, (u) => (u.textCount >= c.minRateMsgs ? round(u.textLen / u.textCount) : null)),
  },
  {
    epithet: '움직이는 갤러리',
    id: 'paparazzi', emoji: '📸', title: '파파라치상', unit: '장', spreadable: true, min: MIN_AWARD_COUNT,
    crit: '사진을 가장 많이 올린 분께 드립니다',
    toast: (n, v) => `${v}의 기록. 이 방의 저장 공간은 ${n}님이 책임졌습니다. 초점은 늘 정확했습니다.`,
    theme: { spot: '255 255 255', glow: '200 220 255', anim: 'blur', watermark: '📸' },
    compute: (c) => by(c.users, (u) => u.photos),
  },
  {
    epithet: '표정 부자',
    id: 'emoticon', emoji: '🎨', title: '이모티콘 부자상', unit: '개', spreadable: true, min: MIN_AWARD_COUNT,
    crit: '이모티콘을 가장 많이 보낸 분께 드립니다',
    toast: (n, v) => `말보다 표정이 많았던 한 해, ${v}. ${n}님의 이모티콘 구독료는 아깝지 않았습니다.`,
    theme: { spot: '255 200 235', glow: '240 150 210', anim: 'drop', watermark: '🎨' },
    compute: (c) => by(c.users, (u) => u.emoticons),
  },
  {
    epithet: '정적을 깨는 개척자',
    id: 'starter', emoji: '🔔', title: '대화 시동꾼상', unit: '회', spreadable: true, min: MIN_AWARD_COUNT,
    crit: '3시간 넘게 조용하던 방에서 먼저 말을 꺼낸 분께 드립니다',
    toast: (n, v) => `${v}, 정적을 깬 용기. ${n}님은 분위기 메이커가 아니라 분위기 개척자입니다.`,
    theme: { spot: '255 245 170', glow: '255 220 90', anim: 'zoom', watermark: '🔔' },
    compute: (c) => by(c.users, (u) => u.starts),
  },
  {
    epithet: '대화의 마침표',
    id: 'closer', emoji: '🧊', title: '분위기 종결자상', unit: '회', spreadable: true, min: MIN_AWARD_COUNT,
    crit: '말한 뒤 3시간 넘게 아무도 답하지 않은 횟수 1위',
    toast: (n, v) => `${n}님의 한마디에 단톡방은 늘 고요해졌습니다. ${v}, 그 정적의 무게를 기립니다.`,
    theme: { spot: '190 235 255', glow: '120 200 240', anim: 'blur', watermark: '🧊' },
    compute: (c) => by(c.users, (u) => u.ends),
  },
  {
    epithet: '알림보다 빠른 손',
    id: 'fastReply', emoji: '⚡', title: '답장 번개상', unit: '초', spreadable: true, order: 'asc',
    crit: '답장이 가장 빠른 분께 드립니다 (메시지 50개 이상)',
    toast: (n, v) => `평균 ${v}. ${n}님은 알림이 울리면 이미 답장이 끝나 있습니다. 읽씹이라는 단어를 모르는 분입니다.`,
    theme: { spot: '255 255 160', glow: '255 240 60', anim: 'flip', watermark: '⚡' },
    compute: (c) =>
      by(c.users, (u) =>
        u.msgs >= Math.max(MIN_MESSAGES_FOR_REPLY_AWARD, c.minRateMsgs) && u.replyCount >= MIN_REPLIES
          ? round(u.replySum / u.replyCount / 1000)
          : null),
  },
  {
    epithet: '흔적 없는 해결사',
    id: 'eraser', emoji: '🗑️', title: '증거인멸상', unit: '개', spreadable: true, min: MIN_AWARD_COUNT,
    crit: '메시지를 가장 많이 삭제한 분께 드립니다',
    toast: (n, v) => `삭제한 메시지 ${v}. 무슨 말이었는지는 영원히 묻혔지만, 지운 흔적만은 모두가 봤습니다. ${n}님, 증거는 남습니다.`,
    theme: { spot: '200 200 210', glow: '150 150 170', anim: 'drop', watermark: '🗑️' },
    compute: (c) => by(c.users, (u) => u.deleted),
  },

  /* ── 관계 상: 답장 관계(5분 안 반응)에서 나온다 ───────────────── */
  {
    epithet: '둘이 하나',
    id: 'soulmate', emoji: '💞', title: '단짝상', unit: '회', spreadable: false, shareable: false,
    crit: '서로 가장 많이 주고받은 두 분께 드립니다 (양쪽 모두 반응)',
    toast: (n, v) => `${n}. 두 분은 서로에게 ${v}나 반응했습니다. 이 방의 대화는 사실 두 분이 이어 가고 있었습니다.`,
    theme: { spot: '255 190 210', glow: '240 120 160', anim: 'zoom', watermark: '💞' },
    compute: (c) => {
      const values = new Map<string, number>();
      const details = new Map<string, string>();
      const seen = new Set<number>();
      for (const { reactor, target } of c.rel.entries()) {
        const a = Math.min(reactor, target), b = Math.max(reactor, target);
        const key = a * (1 << 20) + b;
        if (seen.has(key)) continue;
        seen.add(key);
        const ab = c.rel.get(a, b), ba = c.rel.get(b, a);
        const lo = Math.min(ab, ba), hi = Math.max(ab, ba);
        if (lo < MIN_PAIR_MUTUAL || lo < hi * 0.4) continue; // 한쪽으로 쏠리면 단짝이 아니다
        const label = `${c.users[a].name} & ${c.users[b].name}`;
        values.set(label, ab + ba);
        details.set(label, `${c.users[a].name}→${c.users[b].name} ${ab}회 · ${c.users[b].name}→${c.users[a].name} ${ba}회`);
      }
      return { values, details };
    },
  },
  {
    epithet: '애틋한 시선',
    id: 'crush', emoji: '💔', title: '짝사랑상', unit: '회', spreadable: false, shareable: false,
    crit: '한쪽만 자주 반응한 관계, 가장 쏠린 한 쌍께 드립니다',
    toast: (n, v) => `${n}. 받은 것보다 ${v} 더 반응했습니다. 이 방에서 가장 애틋한 거리입니다.`,
    theme: { spot: '210 190 255', glow: '150 120 220', anim: 'blur', watermark: '💔' },
    compute: (c) => {
      const values = new Map<string, number>();
      const details = new Map<string, string>();
      for (const { reactor: a, target: b, n: ab } of c.rel.entries()) {
        if (ab < MIN_ONESIDED) continue;
        const ba = c.rel.get(b, a);
        if (ba > ab * 0.3) continue; // 상대의 반응이 충분하면 짝사랑이 아니다
        if (ab < c.rel.given(a) * 0.35) continue; // a의 반응이 b 한 사람에게 몰려 있어야 한다
        const label = `${c.users[a].name} → ${c.users[b].name}`;
        values.set(label, ab - ba);
        details.set(label, `${c.users[a].name}→${c.users[b].name} ${ab}회 · ${c.users[b].name}→${c.users[a].name} ${ba}회`);
      }
      return { values, details };
    },
  },
  {
    epithet: '모두의 자석',
    id: 'insa', emoji: '🧲', title: '인싸상', unit: '명', spreadable: false, shareable: false,
    crit: '여러 사람에게서 골고루 반응을 받은 분께 드립니다',
    toast: (n, v) => `${n}님에게는 ${v} 몫의 사람들이 고르게 반응했습니다. 편애 없이 모두가 끌려 온 자석입니다.`,
    theme: { spot: '190 255 225', glow: '100 220 170', anim: 'drop', watermark: '🧲' },
    compute: (c) => {
      const values = new Map<string, number>();
      const details = new Map<string, string>();
      const grouped = new Map<number, number[]>();
      for (const { target, n } of c.rel.entries()) {
        const list = grouped.get(target);
        if (list) list.push(n); else grouped.set(target, [n]);
      }
      for (const [t, list] of grouped) {
        const total = list.reduce((s, x) => s + x, 0);
        if (total < MIN_INSA_RECEIVED || list.length < MIN_INSA_PEOPLE) continue;
        // 반응자 분포의 "유효 인원수" = exp(엔트로피). 고르게 받을수록 실제 인원수에 가까워진다.
        const h = -list.reduce((s, x) => s + (x / total) * Math.log(x / total), 0);
        values.set(c.users[t].name, round(Math.exp(h)));
        details.set(c.users[t].name, `반응 ${total}회를 ${list.length}명에게서 받았습니다`);
      }
      return { values, details };
    },
  },
];

export const AWARD_BY_ID = new Map(AWARDS.map((a) => [a.id, a]));
