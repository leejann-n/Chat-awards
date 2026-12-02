'use client';

import { useEffect, useRef } from 'react';
import { reducedMotion } from '@/lib/motion';

// 가벼운 눈발: 캔버스 하나에 점 몇십 개. 화면이 숨겨지면(탭 전환·전원 끔) 멈추고, 모션 줄이기면 그리지 않는다.
export default function Snow({ count = 60, speed = 1, maxSize = 2.6, alpha = 0.8, paused = false, className = '' }: {
  count?: number; speed?: number; maxSize?: number; alpha?: number; paused?: boolean; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || paused || reducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0, h = 0, raf = 0, last = performance.now();

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // 큰 눈송이는 느리고 크게, 작은 눈송이는 빠르고 흐리게 (깊이감)
    const flakes = Array.from({ length: count }, () => {
      const z = Math.random();
      return { x: Math.random(), y: Math.random(), r: 0.6 + z * maxSize, v: 0.018 + z * 0.05, d: Math.random() * Math.PI * 2, s: 0.4 + Math.random() * 0.8, a: 0.25 + z * 0.75 };
    });

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        ctx.clearRect(0, 0, w, h);
        for (const f of flakes) {
          f.y += f.v * speed * dt * 1.6;
          f.d += f.s * dt;
          const x = (f.x + Math.sin(f.d) * 0.025) * w;
          if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
          ctx.globalAlpha = f.a * alpha;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(x, f.y * h, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [count, speed, maxSize, alpha, paused]);

  return <canvas ref={ref} className={`snow ${className}`} aria-hidden />;
}
