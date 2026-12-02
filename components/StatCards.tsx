'use client';

import type { ChatStats } from '@/lib/model';
import { fmt, short } from '@/lib/copy';
import { useCountUp } from './useCountUp';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

function hourPhrase(h: number) {
  if (h === 0) return '자정';
  if (h < 6) return `새벽 ${h}시`;
  if (h < 12) return `오전 ${h}시`;
  if (h === 12) return '낮 12시';
  if (h < 18) return `오후 ${h - 12}시`;
  return `밤 ${h - 12}시`;
}

// 참가자가 많은 방: 메시지 많은 3명만 보여주고 나머지는 "외 N명"
function participantLine(s: ChatStats): string {
  if (s.participantCount <= 6) return s.participants.map((n) => short(n, 8)).join(', ');
  const top = s.people.slice(0, 3).map((p) => short(p.name, 8));
  return `${top.join(', ')} 외 ${s.participantCount - top.length}명`;
}

/* ── 1부 첫 장: 총 메시지 ───────────────── */
export function Opening({ s }: { s: ChatStats }) {
  const n = useCountUp(s.totalMessages, 2200);
  const len = fmt(s.totalMessages).length;
  const size = len <= 5 ? 25 : len <= 7 ? 19 : 14;
  return (
    <div className="screen card">
      <p className="open-lead serif rise" style={{ fontWeight: 600 }}>{s.year}년, 우리는</p>
      <div className="num gold-text" style={{ fontSize: `${size}cqw`, padding: '2cqw 0' }} aria-label={fmt(s.totalMessages)}>{n}</div>
      <p className="open-tail serif rise" style={{ fontWeight: 600, animationDelay: '0.5s' }}>
        개의 메시지를<br />주고받았습니다
      </p>
      <p className="names rise" style={{ animationDelay: '1s' }}>
        {s.participantCount}명이 함께했습니다
        <br />
        {participantLine(s)}
      </p>
    </div>
  );
}

/* ── 가장 뜨거웠던 날 ──────────────────── */
export function Busiest({ s }: { s: ChatStats }) {
  const b = s.busiestDay!;
  const [y, m, d] = b.date.split('-').map(Number);
  const wd = WEEK[new Date(y, m - 1, d).getDay()];
  const count = useCountUp(b.count, 1200, 500);
  const max = Math.max(...s.monthly.map((x) => x.count), 1);
  const peak = s.monthly.reduce((p, c) => (c.count > p.count ? c : p), s.monthly[0]);
  return (
    <div className="screen card">
      <p className="serif rise" style={{ fontSize: '5.4cqw', fontWeight: 600 }}>단톡방이 가장 시끄러웠던 날은</p>
      <div className="serif gold-text date-big rise" style={{ animationDelay: '0.3s' }}>{m}월 {d}일</div>
      <p className="serif rise" style={{ fontSize: '5cqw', fontWeight: 600, animationDelay: '0.3s' }}>{wd}요일</p>
      <p className="rise" style={{ fontSize: '4.4cqw', marginTop: '4cqw', animationDelay: '0.7s' }}>
        하루에 <span className="num gold-text" style={{ fontSize: '9cqw', margin: '0 1cqw', verticalAlign: '-1cqw' }}>{count}</span>개
      </p>
      <div className="months" aria-hidden>
        {s.monthly.map((x, i) => (
          <i
            key={x.month}
            className={x === peak ? 'peak' : ''}
            style={{ height: `${Math.max(4, (x.count / max) * 100)}%`, animationDelay: `${0.9 + i * 0.05}s` }}
          />
        ))}
      </div>
      <p className="small dim rise" style={{ animationDelay: '1.6s' }}>
        가장 활발했던 달은 {Number(peak.month.slice(5))}월 ({fmt(peak.count)}개)
      </p>
    </div>
  );
}

/* ── 시간대 히트맵 ─────────────────────── */
export function Heat({ s }: { s: ChatStats }) {
  const order = [1, 2, 3, 4, 5, 6, 0]; // 월~일
  let max = 1, pd = 0, ph = 0, total = 0, dawn = 0;
  s.heatmap.forEach((row, d) =>
    row.forEach((c, h) => {
      total += c;
      if (h < 5) dawn += c;
      if (c > max) { max = c; pd = d; ph = h; }
    }),
  );
  const dawnPct = total ? Math.round((dawn / total) * 100) : 0;
  return (
    <div className="screen card">
      <p className="serif rise" style={{ fontSize: '5.4cqw', fontWeight: 600 }}>우리가 가장 자주 모인 시간은</p>
      <div className="serif gold-text rise" style={{ fontSize: '11cqw', animationDelay: '0.3s', lineHeight: 1.2 }}>
        {WEEK[pd]}요일 {hourPhrase(ph)}
      </div>
      <div className="heat" role="img" aria-label="요일과 시간대별 메시지 수 히트맵">
        {order.map((d, rowIdx) => (
          <Row key={d} label={WEEK[d]} row={s.heatmap[d]} max={max} rowIdx={rowIdx} />
        ))}
      </div>
      <div className="heat-x" aria-hidden>
        <span />
        {Array.from({ length: 24 }, (_, h) => <span key={h}>{h % 6 === 0 ? h : ''}</span>)}
      </div>
      <p className="small dim rise" style={{ marginTop: '4cqw', animationDelay: '1.4s' }}>
        새벽 0~5시의 대화가 전체의 {dawnPct}%였습니다
      </p>
    </div>
  );
}

function Row({ label, row, max, rowIdx }: { label: string; row: number[]; max: number; rowIdx: number }) {
  return (
    <>
      <em>{label}</em>
      {row.map((c, h) => (
        <span
          key={h}
          style={{
            background: c === 0 ? 'rgba(247,236,214,0.05)' : `rgba(244,222,157,${0.14 + 0.86 * Math.pow(c / max, 0.8)})`,
            boxShadow: c / max > 0.7 ? '0 0 8px rgba(244,222,157,0.6)' : undefined,
            animationDelay: `${0.5 + (rowIdx * 24 + h) * 0.006}s`,
          }}
        />
      ))}
    </>
  );
}

/* ── 올해의 단어 ───────────────────────── */
export function Words({ s }: { s: ChatStats }) {
  const max = s.topWords[0]?.count || 1;
  return (
    <div className="screen card">
      <p className="serif rise" style={{ fontSize: '5.4cqw', fontWeight: 600 }}>올해 우리가 가장 많이 쓴 말</p>
      <ol className="chart">
        {s.topWords.map((w, i) => (
          <li
            key={w.word}
            className={i === 0 ? 'first' : ''}
            style={{ ['--w' as string]: `${(w.count / max) * 100}%`, animationDelay: `${0.3 + (s.topWords.length - 1 - i) * 0.12}s` }}
          >
            <span className="rk">{i + 1}</span>
            <span className="wd">{w.word}</span>
            <span className="ct">{fmt(w.count)}회</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
