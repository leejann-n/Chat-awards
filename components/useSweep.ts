'use client';

import { useEffect, useState } from 'react';
import { reducedMotion } from '@/lib/motion';
import * as sfx from '@/lib/sfx';

export interface SweepOptions {
  count: number; // 후보 수
  target: number; // 마지막에 멈출 후보 위치
  active: boolean; // true가 되면 시작
  delayMs?: number; // 시작 전 뜸
  steps?: number; // 스포트라이트가 옮겨 다니는 횟수
  slow?: number; // 뒤로 갈수록 느려지는 정도
  holdMs?: number; // 멈춘 뒤 "landed"가 되기까지
}

/** 스포트라이트가 후보 사이를 오가다 점점 느려지며 한 명에게 멈춘다. */
export function useSweep({ count, target, active, delayMs = 500, steps = 9, slow = 5, holdMs = 450 }: SweepOptions) {
  const [state, setState] = useState({ lit: -1, landed: false });
  const instant = active && (reducedMotion() || count < 2); // 연출 없이 바로 멈춘 상태

  useEffect(() => {
    if (!active) return;
    if (instant) return;

    // 0,1,2,1,0,1,2,… 식으로 오가다가 마지막에 target에 서는 구간을 고른다
    const pp: number[] = [];
    for (let r = 0; r < 24; r++) {
      for (let i = 0; i < count; i++) pp.push(i);
      for (let i = count - 2; i > 0; i--) pp.push(i);
    }
    let end = -1;
    for (let i = Math.min(pp.length - 1, steps + 4); i >= steps - 1; i--) if (pp[i] === target) { end = i; break; }
    if (end < 0) end = pp.findIndex((v, i) => i >= steps - 1 && v === target);
    const seq = pp.slice(end - (steps - 1), end + 1);

    const timers: ReturnType<typeof setTimeout>[] = [];
    let t = delayMs;
    seq.forEach((lit, k) => {
      timers.push(setTimeout(() => { setState({ lit, landed: false }); sfx.tick(lit); }, t));
      t += 150 + k * k * slow;
    });
    timers.push(setTimeout(() => setState({ lit: target, landed: true }), t + holdMs));
    return () => timers.forEach(clearTimeout);
  }, [active, instant, count, target, delayMs, steps, slow, holdMs]);

  return instant ? { lit: target, landed: true } : state;
}

/** 결과를 가리지 않으면서 후보 순서를 섞는다 (상 id로 고정 → 다시 봐도 같은 배치) */
export function shuffleStable<T>(items: T[], seed: string): T[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
