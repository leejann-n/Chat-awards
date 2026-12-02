'use client';

import { useEffect, useState } from 'react';
import { LOADING_LINES } from '@/lib/copy';

// 막대는 분석기가 보내 주는 실제 진행률이다.
export default function Loading({ value, label }: { value: number; label: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % LOADING_LINES.length), 900);
    return () => clearInterval(id);
  }, []);
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);

  return (
    <div className="screen loading" role="status">
      <div className="reel" aria-hidden />
      <p className="line serif" key={i} style={{ fontWeight: 600 }}>{LOADING_LINES[i]}</p>
      <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <p className="load-label">{label} · {pct}%</p>
    </div>
  );
}
