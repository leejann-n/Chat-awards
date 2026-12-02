// 반응 관계: A의 메시지 직후 5분 안에 (다른 사람) B가 말하면 "B가 A에게 반응"

export const REACT_WINDOW_MS = 5 * 60 * 1000;

const KEY = 1 << 20; // 사람 수는 100만 명 미만

/** react[b→a]: b가 a에게 반응한 횟수 */
export class Relations {
  private m = new Map<number, number>();
  private byA = new Map<number, number>(); // a가 받은 반응 총합
  private byB = new Map<number, number>(); // b가 한 반응 총합

  add(reactor: number, target: number) {
    const k = reactor * KEY + target;
    this.m.set(k, (this.m.get(k) ?? 0) + 1);
    this.byA.set(target, (this.byA.get(target) ?? 0) + 1);
    this.byB.set(reactor, (this.byB.get(reactor) ?? 0) + 1);
  }
  get(reactor: number, target: number): number {
    return this.m.get(reactor * KEY + target) ?? 0;
  }
  /** 반응을 받은 총합 */
  received(target: number): number {
    return this.byA.get(target) ?? 0;
  }
  /** 반응한 총합 */
  given(reactor: number): number {
    return this.byB.get(reactor) ?? 0;
  }
  /** 0이 아닌 모든 (반응자, 대상, 횟수) */
  entries(): { reactor: number; target: number; n: number }[] {
    const out: { reactor: number; target: number; n: number }[] = [];
    for (const [k, n] of this.m) out.push({ reactor: Math.floor(k / KEY), target: k % KEY, n });
    return out;
  }
  /** target에게 반응한 사람별 횟수 */
  reactorsOf(target: number): number[] {
    const out: number[] = [];
    for (const [k, n] of this.m) if (k % KEY === target) out.push(n);
    return out;
  }
}
