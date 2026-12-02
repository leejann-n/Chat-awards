'use client';

import { useEffect, useMemo, useState, type MutableRefObject } from 'react';
import type { Award, ChatStats } from '@/lib/model';
import { AWARD_BY_ID } from '@/lib/awards';
import { nameSize, short, winnerLabel } from '@/lib/copy';
import { reducedMotion } from '@/lib/motion';
import * as sfx from '@/lib/sfx';
import { device } from '@/lib/device';
import Confetti from './Confetti';
import Nominees from './Nominees';
import Trophy from './Trophy';
import { useCountUp } from './useCountUp';
import { shuffleStable, useSweep } from './useSweep';

export type WonAward = Award & { winner: NonNullable<Award['winner']> };
type SkipRef = MutableRefObject<(() => void) | null>;

function valueText(a: Award, v: number) {
  const dec = Number.isInteger(v) ? 0 : 1;
  return { dec, text: `${v.toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${a.unit}` };
}

// 상 하나의 시퀀스: 상 이름 → 후보 셋이 나란히 → 스포트라이트가 오가다 한 명에게 멈춤 → 나머지는 어두워지고 → 꽃가루 · 트로피 · 수상 소감
export default function AwardCard({ a, stats, skipRef }: { a: WonAward; stats: ChatStats; skipRef: SkipRef }) {
  const def = AWARD_BY_ID.get(a.id)!;
  const theme = def.theme;
  const reduce = reducedMotion();

  const winners = useMemo(() => new Set([a.winner.sender, ...a.coWinners]), [a]);
  const items = useMemo(
    () => shuffleStable(a.top3.map((e) => ({ name: e.sender, win: winners.has(e.sender) })), a.id),
    [a, winners],
  );
  const multi = items.length >= 2 && !reduce;
  const target = Math.max(0, items.findIndex((x) => x.win));

  // 0 상 이름 · 1 후보 등장 · 2 북소리(후보가 1명뿐일 때) · 3 발표
  const [phase, setPhase] = useState(reduce ? 3 : 0);
  const sweep = useSweep({ count: items.length, target, active: phase === 1 && multi, delayMs: 450, steps: 9, slow: 5, holdMs: 450 });

  useEffect(() => {
    if (reduce) return;
    const timers: ReturnType<typeof setTimeout>[] = [setTimeout(() => {
      setPhase(1);
      sfx.drumroll(multi ? 3100 : 2000);
    }, 1000)];
    if (!multi) {
      timers.push(setTimeout(() => setPhase(2), 1700), setTimeout(() => setPhase(3), 3000));
    }
    skipRef.current = () => { timers.forEach(clearTimeout); sfx.silence(); skipRef.current = null; setPhase(3); };
    return () => { timers.forEach(clearTimeout); skipRef.current = null; };
  }, [reduce, multi, skipRef]);

  // 스포트라이트가 멈추고 나머지가 어두워진 뒤 잠깐 뜸을 들이고 발표
  useEffect(() => {
    if (!multi || !sweep.landed || phase !== 1) return;
    const t = setTimeout(() => setPhase(3), 1100);
    return () => clearTimeout(t);
  }, [multi, sweep.landed, phase]);

  useEffect(() => {
    if (phase !== 3) return;
    skipRef.current = null; // 발표 뒤에는 탭이 다음 카드로 이동
    device.announce('🏆 수상자 발표!'); // 다이내믹 아일랜드가 커지고 관객석에서 플래시
    if (!reduce) { sfx.fanfare(); sfx.applause(2400); }
  }, [phase, reduce, skipRef]);

  const done = phase === 3;
  const label = winnerLabel(a);
  const { dec, text } = valueText(a, a.winner.value);
  const count = useCountUp(a.winner.value, 1100, 1200, dec);
  const speech = done ? stats.speeches[a.id] : undefined;
  const tied = 1 + a.coWinners.length;
  const runners = a.top3.filter((e) => !winners.has(e.sender));

  return (
    <div
      className={`screen card award a-${theme.anim}${done ? ' done' : ''}${multi && phase === 1 ? ' picking' : ''}`}
      style={{ ['--spot' as string]: theme.spot, ['--glow' as string]: theme.glow }}
    >
      <div className="mark" aria-hidden>{theme.watermark}</div>
      {done && <div className="spot" aria-hidden />}
      {done && !reduce && <Confetti />}
      <div className="emoji" aria-hidden>{a.emoji}</div>
      <h2 className="serif gold-text title">{a.title}</h2>
      {!done && phase === 0 && <p className="crit">{def.crit}</p>}

      <div className="award-body">
        {!done && phase >= 1 && !multi && <p className="who">수상자는…</p>}
        {!done && phase >= 2 && !multi && <div className="drum" aria-hidden>🥁</div>}
        {!done && phase >= 1 && multi && (
          <>
            <p className="who small-who">오늘의 후보</p>
            <Nominees items={items} lit={sweep.lit} landed={sweep.landed} />
          </>
        )}
        {done && (
          <>
            <Trophy />
            <div className="serif winner gold-text" style={{ fontSize: `${nameSize(label)}cqw` }}>{label}</div>
            {tied > 1 && <p className="co">공동 수상</p>}
            <div className="stat" aria-label={text}>
              <span className="num gold-text">{count}</span>
              <span className="unit">{a.unit}</span>
            </div>
            {a.detail && <p className="detail">{a.detail}</p>}
            <p className="toast">{def.toast(label, text)}</p>
            {speech && (
              <figure className="speech">
                <figcaption>수상 소감</figcaption>
                <blockquote>“{speech.text}”</blockquote>
                <cite>— {speech.note}</cite>
              </figure>
            )}
            {a.special && <p className="special">{a.special}</p>}
            {runners.length > 0 && !a.special && (
              <p className="runners">
                {runners.map((e, i) => `${tied + i + 1}위 ${short(e.sender, 10)} ${valueText(a, e.value).text}`).join('  ·  ')}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
