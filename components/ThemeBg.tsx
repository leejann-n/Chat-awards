'use client';

import { useEffect, useRef, useState } from 'react';
import { useDevice, type ThemePart } from '@/lib/device';

// 폰 안쪽 배경. 부마다 하나씩 겹쳐 두고 현재 테마만 보이게 해서 크로스페이드한다. (안 보이는 층은 그리지도, 움직이지도 않는다.)
// 전부 CSS 그라디언트와 몇 개의 요소뿐이라 가볍다. 글자 대비는 각 테마의 CSS에서 밝기를 눌러서 지킨다.
const n = (c: number) => Array.from({ length: c }, (_, i) => i);

export default function ThemeBg() {
  const theme = useDevice((s) => s.theme);
  const [dim, setDim] = useState(0);
  const prev = useRef<ThemePart>(theme);

  // 부가 바뀔 때 조명이 잠깐 꺼졌다 켜지는 연출
  useEffect(() => {
    if (prev.current === theme) return;
    prev.current = theme;
    const id = requestAnimationFrame(() => setDim((d) => d + 1));
    return () => cancelAnimationFrame(id);
  }, [theme]);

  const on = (t: ThemePart) => (theme === t ? ' on' : '');
  return (
    <div className="bg" aria-hidden>
      <div className={`theme t-open${on('open')}${theme === 'lock' ? ' on' : ''}`}>
        <i className="folds" /><i className="glow" />
      </div>
      <div className={`theme t-p1${on('p1')}`}>
        <i className="grid" />
        {n(7).map((i) => <i key={i} className="spark" style={{ left: `${8 + ((i * 37) % 84)}%`, top: `${10 + ((i * 53) % 78)}%`, animationDelay: `${-i * 0.9}s` }} />)}
      </div>
      <div className={`theme t-p2${on('p2')}`}>
        <i className="desk" /><i className="halftone" />
      </div>
      <div className={`theme t-p3${on('p3')}`}>
        <i className="floor3" /><i className="carpet3" />
        {n(9).map((i) => <i key={i} className="dust" style={{ left: `${(i * 41) % 96}%`, animationDelay: `${-i * 1.7}s`, animationDuration: `${9 + (i % 4) * 3}s` }} />)}
      </div>
      <div className={`theme t-p4${on('p4')}`}>
        {n(6).map((i) => <i key={i} className="orb" style={{ left: `${(i * 23) % 88}%`, top: `${12 + ((i * 37) % 70)}%`, width: `${22 + (i % 3) * 14}cqw`, height: `${22 + (i % 3) * 14}cqw`, animationDelay: `${-i * 3}s`, animationDuration: `${17 + i * 3}s` }} />)}
      </div>
      <div className={`theme t-me${on('me')}`}>
        {n(7).map((i) => <i key={i} className="orb" style={{ left: `${(i * 29) % 90}%`, top: `${8 + ((i * 41) % 76)}%`, width: `${16 + (i % 3) * 12}cqw`, height: `${16 + (i % 3) * 12}cqw`, animationDelay: `${-i * 2.4}s`, animationDuration: `${15 + i * 2}s` }} />)}
      </div>
      <div className={`theme t-grand${on('grand')}`}>
        <i className="gold" /><i className="burst" />
      </div>
      <div className={`theme t-credits${on('credits')}`}>
        <i className="grain" />
        {n(3).map((i) => <i key={i} className="scratch" style={{ animationDelay: `${-i * 0.55}s`, animationDuration: `${1.5 + i * 0.4}s` }} />)}
        <i className="flick" />
      </div>
      <i className="noise" />
      <i key={dim} className={`lights${dim ? ' go' : ''}`} />
    </div>
  );
}
