'use client';

import { useEffect, useRef } from 'react';

const COLORS = ['#f4de9d', '#d9b25a', '#f7ecd6', '#c2294d', '#9c7425'];

// 외부 라이브러리 없이 canvas로 그리는 꽃가루. 한 번 터뜨리고 사라진다.
export default function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    // 양쪽 아래에서 솟구치는 분수 + 위에서 흩날리는 비
    function mk(x: number, y: number, vx: number, vy: number) {
      return {
        x, y, vx, vy, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        c: COLORS[Math.floor(Math.random() * COLORS.length)],
      };
    }
    const fountain = [[0.04, 0.78, 0.35], [0.96, 0.78, -0.35]].flatMap(([bx, by, lean]) =>
      Array.from({ length: 50 }, () => {
        const a = -Math.PI / 2 + lean + (Math.random() - 0.5) * 0.7;
        const sp = (8 + Math.random() * 6) * (w / 400);
        return mk(bx * w, by * h, Math.cos(a) * sp, Math.sin(a) * sp);
      }),
    );
    const rain = Array.from({ length: 50 }, () =>
      mk(Math.random() * w, -20 - Math.random() * h * 0.3, (Math.random() - 0.5) * 2, 1 + Math.random() * 2),
    );
    const parts = [...fountain, ...rain];

    let raf = 0;
    const start = performance.now();
    let prev = start;
    const tick = (now: number) => {
      const t = now - start;
      const k = Math.min(3, (now - prev) / 16.67); // 프레임 속도와 무관하게 같은 속도로 움직이도록 보정
      prev = now;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.vy += 0.2 * (w / 400) * k;
        p.vx *= Math.pow(0.99, k);
        p.x += p.vx * k; p.y += p.vy * k; p.r += p.vr * k;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t / 3600);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (t < 3600) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="confetti" aria-hidden />;
}
