// 분석 결과 타입 + 집계 중간 구조

export interface RankEntry {
  sender: string; // 사람 이름. 관계 상은 "A & B" 또는 "A → B"
  value: number;
}

export interface Award {
  id: string;
  emoji: string;
  title: string; // 특별상이면 "수다왕 특별상"처럼 바뀐 제목
  unit: string; // 수치 단위 (표시용)
  winner: RankEntry | null; // 해당자가 없으면 null
  coWinners: string[]; // 같은 수치로 공동 수상한 다른 사람들 (winner 제외)
  top3: RankEntry[]; // 1~3위 (winner 포함, 공동 수상자도 순위에 들어간다)
  detail?: string; // 수상자 아래 보조 설명 (예: "민준→서연 120회 · 서연→민준 98회")
  special?: string; // 특별상이면 양도 사유 ("지호님이 이미 2관왕이라 차순위에게 드립니다")
}

export interface Speech {
  text: string; // 수상자의 실제 메시지
  note: string; // 어떤 메시지인지 ("새벽 3시 12분에 보낸 메시지")
}

export interface PersonSummary {
  name: string;
  msgs: number;
  k: number; // ㅋ 개수
  photos: number;
  emoticons: number;
  avgLen: number; // 글 메시지 평균 글자 수
  hours: number[]; // 24시간 활동
}

export interface Persona {
  name: string;
  msgs: number;
  phrases: string[]; // 말버릇 TOP 3
  laugh: { style: string; desc: string; avgK: number; kRuns: number; hRuns: number };
  hours: number[]; // 24시간 메시지 수
  chrono: { label: string; desc: string };
  initiative: { label: string; desc: string; openPct: number; respondPct: number } | null;
}

export interface EventDay {
  date: string; // YYYY-MM-DD
  count: number;
  ratio: number; // 평소(하루 중앙값) 대비 배수
  topSpeaker: { name: string; count: number };
  words: string[];
}

export interface QuietSpell {
  start: string; // YYYY-MM-DD
  end: string;
  count: number;
  label: string; // "4월 둘째 주"
  normalWeek: number; // 평소 한 주 메시지 수
}

export interface Streak {
  start: Date;
  end: Date;
  minutes: number;
  messages: number;
  people: number;
}

export interface Graph {
  nodes: { name: string; msgs: number }[];
  edges: { a: number; b: number; w: number }[]; // a<b, w = 서로 주고받은 반응 합
  hidden: number; // 그래프에 못 넣은 사람 수
  pair: [number, number] | null; // 단짝상 두 사람
}

export interface ChatStats {
  year: number;
  years: { year: number; count: number }[]; // 파일에 있는 연도별 메시지 수 (2개 이상이면 선택 UI)
  totalMessages: number;
  participantCount: number;
  participants: string[];
  busiestDay: { date: string; count: number } | null;
  monthly: { month: string; count: number }[];
  heatmap: number[][]; // [요일 0=일 ~ 6=토][시간 0~23]
  topWords: { word: string; count: number }[];
  totalK: number;
  awards: Award[];
  events: EventDay[];
  quiet: QuietSpell | null;
  streak: Streak | null;
  graph: Graph | null;
  personas: Persona[];
  speeches: Record<string, Speech>; // 상 id → 수상 소감
  speechCandidates: Record<string, Speech[]>; // 상 id → 소감 후보 (AI가 고를 때 쓴다)
  people: PersonSummary[]; // 메시지 많은 순 (최대 60명)
}

/** 사람별 집계 */
export interface PerUser {
  idx: number;
  name: string;
  msgs: number;
  k: number;
  dawn: number; // 0~5시 (00:00~04:59) 메시지 수
  textCount: number;
  textLen: number;
  photos: number;
  emoticons: number;
  deleted: number;
  starts: number; // 3시간 넘는 침묵 뒤 첫 발화
  ends: number; // 마지막 발화 뒤 3시간 넘게 침묵
  replySum: number; // ms
  replyCount: number;
  hours: number[]; // 24시간 활동
  kRuns: number; // ㅋ 연속 덩어리 수
  kSum: number;
  hRuns: number;
  opens: number; // 30분 넘는 침묵 뒤 대화를 연 횟수
  responds: number; // 5분 안에 다른 사람에게 반응한 횟수
}

export const blankUser = (idx: number, name: string): PerUser => ({
  idx, name, msgs: 0, k: 0, dawn: 0, textCount: 0, textLen: 0, photos: 0, emoticons: 0,
  deleted: 0, starts: 0, ends: 0, replySum: 0, replyCount: 0,
  hours: Array<number>(24).fill(0), kRuns: 0, kSum: 0, hRuns: 0, opens: 0, responds: 0,
});
