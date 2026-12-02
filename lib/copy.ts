// 화면에 쓰는 문구 · 표시 도우미. (상별 문구는 lib/awards.ts 의 레지스트리에 있다)

export const LOADING_LINES = [
  '심사위원단이 대화를 검토 중입니다…',
  'ㅋ의 개수를 한 땀 한 땀 세고 있습니다…',
  '새벽 3시의 발언을 소환합니다…',
  '누가 누구에게 먼저 답했는지 따지는 중입니다…',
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
