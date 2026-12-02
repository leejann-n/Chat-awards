'use client';

import { useEffect, useRef } from 'react';
import { reducedMotion } from '@/lib/motion';

const COLORS = ['#f4de9d', '#d9b25a', '#fff6d8', '#ff7a98', '#c2294d', '#9ec9ff'];

// 대상 발표용 불꽃놀이: 화면 위쪽 여기저기에서 방사형으로 터진다.
export default function Fireworks({ ms = 7000 }: { ms?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reducedMotion()) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    type P = { x: number; y: number; vx: number; vy: number; life: number; c: string };
    let parts: P[] = [];
    const burst = () => {
      const cx = w * (0.15 + Math.random() * 0.7), cy = h * (0.1 + Math.random() * 0.4);
      const c = COLORS[Math.floor(Math.random() * COLORS.length)];
      const n = 46;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, sp = (2 + Math.random() * 2.6) * (w / 400);
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, c });
      }
    };

    const start = performance.now();
    let prev = start, nextBurst = start + 200, raf = 0;
    const tick = (now: number) => {
      const k = Math.min(3, (now - prev) / 16.67);
      prev = now;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; // 꼬리가 남도록 조금씩만 지운다
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      if (now - start < ms && now >= nextBurst) { burst(); nextBurst = now + 420 + Math.random() * 380; }
      for (const p of parts) {
        p.vy += 0.045 * (w / 400) * k;
        p.vx *= Math.pow(0.985, k); p.vy *= Math.pow(0.985, k);
        p.x += p.vx * k; p.y += p.vy * k; p.life -= 0.011 * k;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      parts = parts.filter((p) => p.life > 0);
      if (now - start < ms + 2500) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ms]);

  return <canvas ref={ref} className="fireworks" aria-hidden />;
}
