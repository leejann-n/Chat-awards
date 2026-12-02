'use client';

import type { AiQuote, AiTitle } from '@/lib/ai';
import { short } from '@/lib/copy';

// AI 심사 결과 카드: 명대사(1~2장) + 개인 칭호(1장)
export function Quotes({ items, offset }: { items: AiQuote[]; offset: number }) {
  return (
    <div className="screen card">
      <p className="serif gold-text rise" style={{ fontSize: '8cqw' }}>
        {offset === 0 ? '올해의 명대사' : '올해의 명대사, 이어서'}
      </p>
      <div className="quotes">
        {items.map((q, i) => (
          <blockquote key={i} className="quote" style={{ animationDelay: `${0.35 + i * 0.5}s` }}>
            <span className="rk">{offset + i + 1}</span>
            <div>
              <p className="q-text serif">“{q.text}”</p>
              <p className="q-by">{short(q.sender, 16)}</p>
              <p className="q-note">{q.comment}</p>
            </div>
          </blockquote>
        ))}
      </div>
    </div>
  );
}

export function Titles({ items }: { items: AiTitle[] }) {
  return (
    <div className="screen card">
      <p className="serif rise" style={{ fontSize: '5.4cqw', fontWeight: 600 }}>AI 심사위원이 붙여준 칭호</p>
      <div className="titles">
        {items.map((t, i) => (
          <div key={t.sender} className="title-row" style={{ animationDelay: `${0.3 + i * 0.35}s` }}>
            <span className="t-name">{short(t.sender, 16)}</span>
            <span className="t-title serif gold-text">{t.title}</span>
            <span className="t-desc">{t.description}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
