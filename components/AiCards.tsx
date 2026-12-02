'use client';

import type { AiPerson, AiProphecy, AiQuote } from '@/lib/ai';
import { short } from '@/lib/copy';

// 결과가 아직 안 왔을 때: 카드는 그대로 보여주되 로딩 연출로 버틴다. (시상식 진행은 막지 않는다 — 탭하면 넘어간다.)
export function AiWait({ title, line }: { title: string; line: string }) {
  return (
    <div className="screen card ai-wait">
      <p className="serif gold-text rise" style={{ fontSize: '8cqw' }}>{title}</p>
      <div className="wait-dots" aria-hidden><i /><i /><i /></div>
      <p className="small dim" role="status">{line}</p>
      <p className="small dim wait-skip">기다리지 않고 넘겨도 괜찮아요</p>
    </div>
  );
}

/* ── 올해의 명대사 ──────────────────────── */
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

/* ── 개인 시상: AI 칭호 + 시상 멘트 ───────────── */
export function PersonAward({ p, guess }: { p: AiPerson; guess: boolean }) {
  return (
    <div className="screen card p-award">
      <p className="small dim rise">{guess ? '사회자가 준비한 한마디' : 'AI 심사위원이 드리는 칭호'}</p>
      <h2 className="serif rise pa-name" style={{ animationDelay: '0.2s' }}>{short(p.name, 10)}</h2>
      <p className="serif gold-text rise pa-title" style={{ animationDelay: '0.7s' }}>“{p.title}”</p>
      <p className="pa-toast rise" style={{ animationDelay: '1.5s' }}>{p.toast}</p>
    </div>
  );
}

/* ── 내년 예언 ────────────────────────── */
export function Prophecy({ year, items }: { year: number; items: AiProphecy[] }) {
  return (
    <div className="screen card prophecy">
      <p className="small dim rise">엔딩 직전, 마지막 순서입니다</p>
      <h2 className="serif gold-text rise pr-title" style={{ animationDelay: '0.2s' }}>{year} 단톡방 예언</h2>
      <ul className="pr-list">
        {items.map((x, i) => (
          <li key={x.name} style={{ animationDelay: `${0.7 + i * 0.5}s` }}>
            <p className="pr-text serif">{x.text}</p>
            <p className="pr-pct"><span className="num gold-text">{x.pct}</span><small>%</small></p>
          </li>
        ))}
      </ul>
    </div>
  );
}
