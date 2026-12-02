'use client';

import { useMemo } from 'react';
import { useDevice } from '@/lib/device';
import Snow from './Snow';

// 폰 바깥의 시상식 무대: 벨벳 커튼, 관객석 실루엣, 천장 빛줄기, 원근 레드카펫, 보케, 눈, 카메라 플래시.
// 데스크톱 프레임이 보일 때만 CSS로 나타난다(모바일에서는 display:none). 조명 색은 .hall[data-part]의 변수를 따른다.

// 서버·클라이언트가 같은 결과를 내도록 시드 난수를 쓴다
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const W = 1600;
function audience() {
  const r = rng(7);
  const figs: { x: number; y: number; r: number; row: number; bob: number; phone: boolean }[] = [];
  for (const [row, n, y, rad] of [[0, 34, 112, 15], [1, 25, 168, 22]] as const) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (W / n) + (r() - 0.5) * (W / n) * 0.45;
      figs.push({ x, y: y + (r() - 0.5) * 12, r: rad * (0.9 + r() * 0.25), row, bob: r() < 0.32 ? 1 + Math.floor(r() * 3) : 0, phone: r() < 0.09 });
    }
  }
  return figs;
}

function bokeh() {
  const r = rng(21);
  return Array.from({ length: 16 }, () => ({
    x: r() * 100, y: 8 + r() * 78, s: 36 + r() * 120, o: 0.07 + r() * 0.16, d: 16 + r() * 22, dl: -r() * 30, c: r() < 0.5 ? 'a' : 'b',
  }));
}

export default function StageBackdrop() {
  const figs = useMemo(() => audience(), []);
  const dots = useMemo(() => bokeh(), []);
  const flashId = useDevice((s) => s.flashId);
  const off = useDevice((s) => s.screen === 'off');

  // 발표 순간마다 관객석 여기저기서 번쩍 (같은 flashId면 같은 배치)
  const cams = useMemo(() => {
    if (!flashId) return [];
    const r = rng(flashId * 97 + 3);
    return Array.from({ length: 9 }, (_, i) => ({ x: 6 + r() * 88, y: 8 + r() * 62, d: Math.floor(r() * 1000) + i * 40, s: 0.7 + r() * 0.9 }));
  }, [flashId]);

  const weave = [3, 7, 12, 18, 25, 33, 40].map((y) => ({ y, l: 43 - 61 * (y / 40), r: 57 + 61 * (y / 40) }));

  return (
    <div className="stage" aria-hidden>
      <div className="st-wall" />

      <svg className="st-aud" viewBox={`0 0 ${W} 220`} preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="aud-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--st-a)', stopOpacity: 0.55 }} />
            <stop offset="0.35" stopColor="#12060c" />
            <stop offset="1" stopColor="#050205" />
          </linearGradient>
          <linearGradient id="aud-rim2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--st-a)', stopOpacity: 0.3 }} />
            <stop offset="0.4" stopColor="#09030a" />
            <stop offset="1" stopColor="#030103" />
          </linearGradient>
        </defs>
        {figs.map((f, i) => {
          const fill = f.row ? 'url(#aud-rim2)' : 'url(#aud-rim)';
          return (
            <g key={i} className={f.bob ? `aud bob${f.bob}` : 'aud'} style={{ animationDelay: `${-(i % 7) * 0.9}s` }}>
              <path d={`M${f.x - f.r * 2},230 Q${f.x - f.r * 2},${f.y + f.r * 1.2} ${f.x},${f.y + f.r * 1.15} Q${f.x + f.r * 2},${f.y + f.r * 1.2} ${f.x + f.r * 2},230 Z`} fill={fill} />
              <circle cx={f.x} cy={f.y} r={f.r} fill={fill} />
              {f.phone && <rect className="phone-glow" x={f.x + f.r * 0.6} y={f.y - f.r * 2.1} width={f.r * 0.8} height={f.r * 1.2} rx="2" style={{ animationDelay: `${-(i % 5) * 1.3}s` }} />}
            </g>
          );
        })}
      </svg>

      <div className="st-beams"><i /><i /><i /><i /></div>

      <div className="st-floor" />
      <svg className="st-carpet" viewBox="0 0 100 40" preserveAspectRatio="none">
        <defs>
          <linearGradient id="carpet-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a0b1c" />
            <stop offset="0.5" stopColor="#8a1a35" />
            <stop offset="1" stopColor="#c42648" />
          </linearGradient>
        </defs>
        <polygon points="43,0 57,0 118,40 -18,40" fill="url(#carpet-g)" />
        {weave.map((w) => <line key={w.y} x1={w.l} y1={w.y} x2={w.r} y2={w.y} stroke="rgba(0,0,0,0.2)" strokeWidth="0.25" vectorEffect="non-scaling-stroke" />)}
        <line x1="43" y1="0" x2="-18" y2="40" stroke="#d9b25a" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1="57" y1="0" x2="118" y2="40" stroke="#d9b25a" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="st-bokeh">
        {dots.map((d, i) => (
          <i key={i} className={`bk-${d.c}`} style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, opacity: d.o, animationDuration: `${d.d}s`, animationDelay: `${d.dl}s` }} />
        ))}
      </div>
      <Snow className="st-snow" count={55} speed={0.8} maxSize={2} alpha={0.55} paused={off} />

      <div className="st-cams">
        {cams.map((c, i) => <b key={`${flashId}-${i}`} style={{ left: `${c.x}%`, top: `${c.y}%`, animationDelay: `${c.d}ms`, ['--s' as string]: c.s }} />)}
      </div>

      <div className="st-curtain l" />
      <div className="st-curtain r" />
      <div className="st-valance" />
    </div>
  );
}
