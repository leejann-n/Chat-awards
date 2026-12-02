// 시상 카드 카피. 상마다 기준 한 줄(crit) + 수상 멘트(toast)

export interface AwardCopy {
  crit: string;
  toast: (name: string, value: string) => string;
}

export const AWARD_COPY: Record<string, AwardCopy> = {
  chatter: {
    crit: '올해 가장 많은 메시지를 보낸 분께 드립니다',
    toast: (n, v) => `${v}의 발언. 이 방에 침묵이 없었던 이유는 ${n}님이었습니다.`,
  },
  laugh: {
    crit: 'ㅋ을 가장 아낌없이 쓴 분께 드립니다',
    toast: (n, v) => `${v}의 ㅋ으로 이 방의 평균 기온을 올렸습니다. ${n}님의 ㅋ 키는 은퇴를 요청했습니다.`,
  },
  dawn: {
    crit: '새벽 0시~5시에 가장 깨어 있던 분께 드립니다',
    toast: (n, v) => `모두가 잠든 시간, 혼자 인생을 고민한 ${n}님. 메시지의 ${v}가 새벽에 쓰였습니다.`,
  },
  longform: {
    crit: '메시지 한 통이 가장 길었던 분께 드립니다',
    toast: (n, v) => `한 번에 평균 ${v}. 읽는 쪽의 스크롤 근육은 ${n}님 덕분에 단련되었습니다.`,
  },
  paparazzi: {
    crit: '사진을 가장 많이 올린 분께 드립니다',
    toast: (n, v) => `${v}의 기록. 이 방의 저장 공간은 ${n}님이 책임졌습니다. 초점은 늘 정확했습니다.`,
  },
  emoticon: {
    crit: '이모티콘을 가장 많이 보낸 분께 드립니다',
    toast: (n, v) => `말보다 표정이 많았던 한 해, ${v}. ${n}님의 이모티콘 구독료는 아깝지 않았습니다.`,
  },
  starter: {
    crit: '3시간 넘게 조용하던 방에서 먼저 말을 꺼낸 분께 드립니다',
    toast: (n, v) => `${v}, 정적을 깬 용기. ${n}님은 분위기 메이커가 아니라 분위기 개척자입니다.`,
  },
  closer: {
    crit: '말한 뒤 3시간 넘게 아무도 답하지 않은 횟수 1위',
    toast: (n, v) => `${n}님의 한마디에 단톡방은 늘 고요해졌습니다. ${v}, 그 정적의 무게를 기립니다.`,
  },
  fastReply: {
    crit: '답장이 가장 빠른 분께 드립니다 (메시지 50개 이상)',
    toast: (n, v) => `평균 ${v}. ${n}님은 알림이 울리면 이미 답장이 끝나 있습니다. 읽씹이라는 단어를 모르는 분입니다.`,
  },
  eraser: {
    crit: '메시지를 가장 많이 삭제한 분께 드립니다',
    toast: (n, v) => `삭제한 메시지 ${v}. 무슨 말이었는지는 영원히 묻혔지만, 지운 흔적만은 모두가 봤습니다. ${n}님, 증거는 남습니다.`,
  },
};

export const LOADING_LINES = [
  '심사위원단이 대화를 검토 중입니다…',
  'ㅋ의 개수를 한 땀 한 땀 세고 있습니다…',
  '새벽 3시의 발언을 소환합니다…',
  '삭제된 메시지의 흔적을 추적하는 중입니다…',
  '봉투에 수상자 이름을 봉인하고 있습니다…',
];

export const fmt = (n: number) => n.toLocaleString('ko-KR');

// 이름이 길어도 좁은 자리(영수증, 순위 줄 등)가 깨지지 않게 글자 수 기준으로 줄인다. (이모지가 반으로 잘리지 않도록 코드포인트 단위)
export function short(name: string, max: number): string {
  const chars = [...name.trim()];
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max - 1).join('')}…`;
}

// 공동 수상이면 "A · B"
export function winnerLabel(a: { winner: { sender: string } | null; coWinners: string[] }): string {
  if (!a.winner) return '';
  return [a.winner.sender, ...a.coWinners].map((n) => short(n, 14)).join(' · ');
}

// 수상자 이름 표시 크기(cqw): 길수록 작게. 한 줄에 들어오지 않으면 줄바꿈된다.
export function nameSize(label: string): number {
  const n = [...label].length;
  return n <= 4 ? 16 : n <= 6 ? 13 : n <= 9 ? 10 : n <= 14 ? 7.5 : 5.5;
}
