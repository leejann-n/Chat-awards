'use client';

import { useEffect, useState } from 'react';
import { LOADING_LINES } from '@/lib/copy';

export default function Loading() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % LOADING_LINES.length), 900);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="screen loading" role="status">
      <div className="reel" aria-hidden />
      <p className="line serif" key={i} style={{ fontWeight: 600 }}>{LOADING_LINES[i]}</p>
      <div className="meter" aria-hidden><i /></div>
    </div>
  );
}
