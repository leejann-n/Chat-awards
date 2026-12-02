'use client';

import { short } from '@/lib/copy';

export interface Nominee { name: string; sub?: string; win: boolean }

// 후보 이름이 나란히 뜨고, 스포트라이트(빔)가 옮겨 다니다 한 명에게 멈춘다. 멈추면 나머지는 어두워진다.
export default function Nominees({ items, lit, landed, big = false }: { items: Nominee[]; lit: number; landed: boolean; big?: boolean }) {
  const n = items.length;
  const beamAt = lit >= 0 ? ((lit + 0.5) / n) * 100 : 50;
  return (
    <div className={`nominees n${n}${big ? ' big' : ''}`} role="list" aria-label="후보">
      <div className={`beam${lit >= 0 ? ' on' : ''}${landed ? ' landed' : ''}`} style={{ left: `${beamAt}%` }} aria-hidden />
      {items.map((nm, i) => {
        const cls = lit < 0 ? '' : landed ? (nm.win ? ' lit won' : ' dim') : i === lit ? ' lit' : '';
        const len = [...nm.name].length;
        return (
          <div key={nm.name} role="listitem" className={`nom${cls}`} style={{ animationDelay: `${i * 0.18}s` }}>
            <span className="serif nom-name" style={{ fontSize: `${(big ? 1.25 : 1) * (len <= 3 ? 8 : len <= 5 ? 5.2 : len <= 8 ? 4.2 : 3.4)}cqw` }}>{short(nm.name, 14)}</span>
            {nm.sub && <span className="nom-sub">{nm.sub}</span>}
          </div>
        );
      })}
    </div>
  );
}
