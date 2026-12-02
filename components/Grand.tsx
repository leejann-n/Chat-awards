'use client';

import { useEffect, useState, type MutableRefObject } from 'react';
import type { ChatStats } from '@/lib/model';
import { grandPrize, speechFor } from '@/lib/broadcast';
import { nameSize, short } from '@/lib/copy';
import { reducedMotion } from '@/lib/motion';
import * as sfx from '@/lib/sfx';
import { device } from '@/lib/device';
import Confetti from './Confetti';
import Fireworks from './Fireworks';
import Nominees from './Nominees';
import { shuffleStable, useSweep } from './useSweep';

function Crown() {
  return (
    <svg className="crown" viewBox="0 0 120 80" aria-hidden>
      <defs>
        <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" /><stop offset="0.55" stopColor="#d9b25a" /><stop offset="1" stopColor="#8a6420" />
        </linearGradient>
      </defs>
      <path d="M8 64 L16 18 L42 40 L60 8 L78 40 L104 18 L112 64 Z" fill="url(#cg)" />
      <rect x="8" y="62" width="104" height="12" rx="3" fill="url(#cg)" />
      <circle cx="16" cy="16" r="6" fill="#c2294d" /><circle cx="60" cy="6" r="7" fill="#c2294d" /><circle cx="104" cy="16" r="6" fill="#c2294d" />
      <circle cx="36" cy="68" r="3" fill="#7a1830" /><circle cx="60" cy="68" r="3" fill="#7a1830" /><circle cx="84" cy="68" r="3" fill="#7a1830" />
    </svg>
  );
}

// 가장 마지막, 가장 화려하게: 어두워진 무대 → 후보 셋 → 스포트라이트 → 광선 · 왕관 · 불꽃놀이
export default function Grand({ stats, skipRef }: { stats: ChatStats; skipRef: MutableRefObject<(() => void) | null> }) {
  const gp = grandPrize(stats)!;
  const reduce = reducedMotion();
  const [phase, setPhase] = useState(reduce ? 3 : 0); // 0 어둠 · 1 후보 · 3 발표
  const order = shuffleStable(gp.nominees, 'grand');
  const target = order.findIndex((x) => x.name === gp.winner.name);
  const multi = order.length >= 2 && !reduce;
  const sweep = useSweep({ count: order.length, target, active: phase === 1, delayMs: 600, steps: 10, slow: 7, holdMs: 700 });

  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(() => setPhase(1), 1900);
    sfx.drumroll(multi ? 7000 : 3200);
    const done = multi ? null : setTimeout(() => setPhase(3), 4800);
    skipRef.current = () => { clearTimeout(t); if (done) clearTimeout(done); sfx.silence(); skipRef.current = null; setPhase(3); };
    return () => { clearTimeout(t); if (done) clearTimeout(done); skipRef.current = null; };
  }, [reduce, multi, skipRef]);

  // 스포트라이트가 멈추면 잠깐 뜸을 들이고 발표
  useEffect(() => {
    if (!sweep.landed || phase !== 1) return;
    const t = setTimeout(() => setPhase(3), 900);
    return () => clearTimeout(t);
  }, [sweep.landed, phase]);

  useEffect(() => {
    if (phase !== 3) return;
    skipRef.current = null;
    device.announce('👑 대상 발표!');
    sfx.fanfare(true);
    sfx.applause(5200, 1.2);
  }, [phase, skipRef]);

  const win = gp.winner;
  const speech = phase === 3 ? speechFor(stats, win.name) : null;
  return (
    <div className={`screen card grand${phase === 3 ? ' done' : ''}`}>
      {phase === 3 && <div className="rays" aria-hidden />}
      {phase === 3 && <Fireworks />}
      {phase === 3 && <Confetti />}
      <p className="g-kicker serif">{phase === 3 ? '올해의' : '올해의 대상은…'}</p>
      <h2 className="g-title serif gold-text">대상</h2>

      {phase < 3 && (
        <div className="g-stage">
          {phase === 1 && (
            <Nominees
              big
              items={order.map((o) => ({ name: o.name, sub: `${o.score}점`, win: o.name === win.name }))}
              lit={sweep.lit}
              landed={sweep.landed}
            />
          )}
          {phase === 0 && <div className="drum" aria-hidden>🥁</div>}
        </div>
      )}

      {phase === 3 && (
        <div className="g-reveal">
          <Crown />
          <div className="serif winner gold-text g-name" style={{ fontSize: `${nameSize(short(win.name, 14)) * 1.1}cqw` }}>{short(win.name, 14)}</div>
          <p className="g-score"><span className="num gold-text">{win.score}</span><small>점 · {win.wins.length}관왕</small></p>
          <p className="g-wins">{win.wins.slice(0, 6).map((w) => <i key={w}>{w}</i>)}{win.wins.length > 6 && <i>외 {win.wins.length - 6}개</i>}</p>
          {speech && (
            <figure className="speech g-speech">
              <figcaption>대상 수상 소감</figcaption>
              <blockquote>“{speech.text}”</blockquote>
              <cite>— {speech.note}</cite>
            </figure>
          )}
          <p className="g-others">
            {gp.nominees.slice(1).map((n, i) => `${i + 2}위 ${short(n.name, 8)} ${n.score}점`).join('  ·  ')}
          </p>
        </div>
      )}
    </div>
  );
}
