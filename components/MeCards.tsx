'use client';

import type { AiProphecy } from '@/lib/ai';
import type { ChatStats } from '@/lib/model';
import { fmt, short } from '@/lib/copy';
import { hourPhrase, type Me } from '@/lib/personal';
import { useCountUp } from './useCountUp';

/* ── 당신은 누구인가요? ─────────────────── */
export function Who({ stats, onPick, onSkip }: { stats: ChatStats; onPick: (name: string) => void; onSkip: () => void }) {
  return (
    <div className="screen card who-card">
      <p className="serif gold-text rise" style={{ fontSize: '9cqw' }}>당신은 누구인가요?</p>
      <p className="small dim rise" style={{ animationDelay: '0.2s' }}>나를 고르면 내가 받은 상과 기록만 모아<br />나만의 결산을 만들어 드려요</p>
      <div className="who-list" role="listbox" aria-label="참여자" onClick={(e) => e.stopPropagation()}>
        {stats.people.map((p) => (
          <button key={p.name} type="button" role="option" aria-selected={false} onClick={() => onPick(p.name)}>
            <b>{short(p.name, 12)}</b>
            <small>{fmt(p.msgs)}개</small>
          </button>
        ))}
      </div>
      <button type="button" className="end-link" onClick={(e) => { e.stopPropagation(); onSkip(); }}>건너뛰고 전체 시상식 보기</button>
    </div>
  );
}

/* ── 나의 한 해: 첫 장 ─────────────────── */
export function MeIntro({ me, year }: { me: Me; year: number }) {
  const n = useCountUp(me.summary.msgs, 1600, 600);
  return (
    <div className="screen card me-intro">
      <p className="small dim rise">{year}년 나만의 결산</p>
      <h2 className="serif gold-text rise me-name" style={{ animationDelay: '0.2s', fontSize: `${[...me.name].length <= 4 ? 16 : [...me.name].length <= 8 ? 11 : 8}cqw` }}>{short(me.name, 14)}</h2>
      <p className="serif rise" style={{ animationDelay: '0.6s', fontSize: '5cqw', fontWeight: 600 }}>님은 올해</p>
      <div className="num gold-text" style={{ fontSize: '19cqw', padding: '1cqw 0' }} aria-label={fmt(me.summary.msgs)}>{n}</div>
      <p className="serif rise" style={{ animationDelay: '1s', fontSize: '5cqw', fontWeight: 600 }}>개의 메시지를 보냈습니다</p>
      <p className="rise me-rank" style={{ animationDelay: '1.4s' }}>
        <span>전체 {me.of}명 중</span><b className="num gold-text">{me.rank}</b><span>위 · 전체의 {me.sharePct}%</span>
      </p>
    </div>
  );
}

/* ── 나의 기록 ────────────────────────── */
export function MeRecord({ me }: { me: Me }) {
  const maxH = Math.max(...me.summary.hours, 1);
  const rows: [string, string][] = [
    ['ㅋ 사용량', `${fmt(me.summary.k)}개`],
    ['사진·이모티콘', `${fmt(me.summary.photos)}장 · ${fmt(me.summary.emoticons)}개`],
    ['한 번에 쓰는 글', `평균 ${me.summary.avgLen}자`],
  ];
  return (
    <div className="screen card me-record">
      <p className="serif gold-text rise" style={{ fontSize: '8cqw' }}>{short(me.name, 8)}님의 기록</p>
      <p className="small dim rise" style={{ animationDelay: '0.2s' }}>가장 활발한 시간은 <b style={{ color: 'var(--gold-hi)' }}>{hourPhrase(me.peakHour)}</b></p>
      <div className="p-hours me-hours rise" aria-hidden style={{ animationDelay: '0.5s' }}>
        {me.summary.hours.map((c, h) => (
          <i key={h} className={h === me.peakHour ? 'peak' : ''} style={{ height: `${Math.max(4, (c / maxH) * 100)}%` }} />
        ))}
      </div>
      <div className="p-axis" aria-hidden><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
      <p className="small dim rise" style={{ animationDelay: '0.8s' }}>새벽 0~5시 활동 {me.dawnPct}%</p>
      <ul className="me-rows">
        {rows.map(([k, v], i) => (
          <li key={k} className="rise" style={{ animationDelay: `${1 + i * 0.25}s` }}><span>{k}</span><b className="serif">{v}</b></li>
        ))}
      </ul>
      {me.persona && me.persona.phrases.length > 0 && (
        <p className="p-chips rise" style={{ animationDelay: '1.8s' }}>{me.persona.phrases.map((w) => <i key={w}>“{short(w, 10)}”</i>)}</p>
      )}
    </div>
  );
}

/* ── 내가 받은 상 ─────────────────────── */
export function MeAwards({ me }: { me: Me }) {
  const MAX = 6;
  const wins = me.wins.slice(0, MAX);
  const near = me.near.slice(0, MAX - Math.min(wins.length, MAX - 2));
  return (
    <div className="screen card me-awards">
      <p className="serif gold-text rise" style={{ fontSize: '8cqw' }}>
        {me.wins.length ? `${short(me.name, 8)}님이 받은 상` : '아쉽게도 수상은 없지만'}
      </p>
      {me.wins.length > 0 && <p className="small dim rise" style={{ animationDelay: '0.2s' }}>총 {me.wins.length}관왕</p>}
      <ul className="me-list">
        {wins.map((a, i) => (
          <li key={a.id} className="win" style={{ animationDelay: `${0.4 + i * 0.3}s` }}>
            <span className="me-emoji" aria-hidden>{a.emoji}</span>
            <b className="serif">{a.title}</b>
            <em>{fmt(a.value)}{a.unit}</em>
          </li>
        ))}
        {me.wins.length > wins.length && <li className="more">외 {me.wins.length - wins.length}개</li>}
        {near.map((a, i) => (
          <li key={a.id} className="near" style={{ animationDelay: `${0.4 + (wins.length + i) * 0.3}s` }}>
            <span className="me-emoji" aria-hidden>{a.emoji}</span>
            <b>{a.title}</b>
            <em>{a.rank}위 · {fmt(a.value)}{a.unit}</em>
          </li>
        ))}
        {!me.wins.length && !near.length && <li className="more">조용히 방을 지켜 준 숨은 공신이었어요</li>}
      </ul>
    </div>
  );
}

/* ── 나의 내년 ────────────────────────── */
export function MeFuture({ year, p }: { year: number; p: AiProphecy }) {
  return (
    <div className="screen card me-future">
      <p className="small dim rise">{year} 나의 예언</p>
      <p className="serif gold-text rise me-fut-text" style={{ animationDelay: '0.4s' }}>{p.text}</p>
      <p className="rise" style={{ animationDelay: '1.2s' }}><span className="num gold-text" style={{ fontSize: '14cqw' }}>{p.pct}</span><span className="serif" style={{ fontSize: '5cqw' }}>%</span></p>
    </div>
  );
}
