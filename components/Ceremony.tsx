'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { Award, ChatStats } from '@/lib/model';
import { AWARD_BY_ID } from '@/lib/awards';
import type { AiQuote, AiResult, AiTitle } from '@/lib/ai';
import { fmt, nameSize, short, winnerLabel } from '@/lib/copy';
import Confetti from './Confetti';
import Trophy from './Trophy';
import Ending from './Ending';
import { Quotes, Titles } from './AiCards';
import { Events, GraphCard, PersonaCard, Quiet, StreakCard } from './StoryCards';

type CardDef =
  | { k: 'open' }
  | { k: 'busiest' }
  | { k: 'heat' }
  | { k: 'words' }
  | { k: 'events' }
  | { k: 'quiet' }
  | { k: 'streak' }
  | { k: 'graph' }
  | { k: 'persona'; i: number }
  | { k: 'award'; a: Award & { winner: NonNullable<Award['winner']> } }
  | { k: 'quotes'; items: AiQuote[]; offset: number }
  | { k: 'titles'; items: AiTitle[] }
  | { k: 'end' };

type SkipRef = MutableRefObject<(() => void) | null>;

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

function useCountUp(target: number, ms = 1800, delay = 0, decimals = 0) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const t0 = performance.now() + (reduce ? 0 : delay);
    const tick = (now: number) => {
      const p = reduce ? 1 : Math.min(1, Math.max(0, (now - t0) / ms));
      setV(target * (p === 1 ? 1 : 1 - Math.pow(2, -10 * p)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, delay]);
  return v.toLocaleString('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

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
  const top = s.awards.find((a) => a.id === 'chatter')?.top3.map((e) => short(e.sender, 8)) ?? [];
  return `${top.join(', ')} 외 ${s.participantCount - top.length}명`;
}

/* ── 오프닝 ─────────────────────────────── */
function Opening({ s, onYear }: { s: ChatStats; onYear: (y: number) => void }) {
  const year = s.year;
  const n = useCountUp(s.totalMessages, 2200);
  const len = fmt(s.totalMessages).length;
  const size = len <= 5 ? 25 : len <= 7 ? 19 : 14;
  return (
    <div className="screen card">
      <p className="open-lead serif rise" style={{ fontWeight: 600 }}>{year}년, 우리는</p>
      <div className="num gold-text" style={{ fontSize: `${size}cqw`, padding: '2cqw 0' }} aria-label={fmt(s.totalMessages)}>{n}</div>
      <p className="open-tail serif rise" style={{ fontWeight: 600, animationDelay: '0.5s' }}>
        개의 메시지를<br />주고받았습니다
      </p>
      <p className="names rise" style={{ animationDelay: '1s' }}>
        {s.participantCount}명이 함께했습니다
        <br />
        {participantLine(s)}
      </p>
      {s.years.length > 1 && (
        <div className="years" onClick={(e) => e.stopPropagation()}>
          <span>어느 해로 볼까요?</span>
          {s.years.map((y) => (
            <button key={y.year} type="button" className={y.year === s.year ? 'on' : ''} onClick={() => onYear(y.year)} aria-pressed={y.year === s.year}>
              {y.year}년 <small>{fmt(y.count)}</small>
            </button>
          ))}
        </div>
      )}
      <p className="tap-hint">화면을 탭하면 시상식이 시작됩니다</p>
    </div>
  );
}

/* ── 가장 뜨거웠던 날 ──────────────────── */
function Busiest({ s }: { s: ChatStats }) {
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
function Heat({ s }: { s: ChatStats }) {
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
        {order.map((d) => (
          <Row key={d} label={WEEK[d]} row={s.heatmap[d]} max={max} rowIdx={order.indexOf(d)} />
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
function Words({ s }: { s: ChatStats }) {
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

/* ── 시상 카드 ─────────────────────────── */
function valueText(a: Award, v: number) {
  const dec = Number.isInteger(v) ? 0 : 1;
  return { dec, text: `${v.toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${a.unit}` };
}

function AwardCard({ a, skipRef }: { a: Extract<CardDef, { k: 'award' }>['a']; skipRef: SkipRef }) {
  const [phase, setPhase] = useState(0); // 0 상 이름 · 1 "수상자는…" · 2 북소리 · 3 공개
  const def = AWARD_BY_ID.get(a.id)!;
  const theme = def.theme;

  useEffect(() => {
    const t = [
      setTimeout(() => setPhase(1), 900),
      setTimeout(() => setPhase(2), 1500),
      setTimeout(() => setPhase(3), 3000), // 북소리 1.5초
    ];
    skipRef.current = () => {
      t.forEach(clearTimeout);
      skipRef.current = null;
      setPhase(3);
    };
    return () => {
      t.forEach(clearTimeout);
      skipRef.current = null;
    };
  }, [skipRef]);

  useEffect(() => {
    if (phase === 3) skipRef.current = null; // 공개 후에는 탭이 다음 카드로 이동
  }, [phase, skipRef]);

  const done = phase === 3;
  const label = winnerLabel(a);
  const { dec, text } = valueText(a, a.winner.value);
  const tiedCount = 1 + a.coWinners.length;
  const runnersUp = a.top3.filter((e) => e.value !== a.winner.value);
  const count = useCountUp(a.winner.value, 1100, 1200, dec);

  return (
    <div
      className={`screen card award a-${theme.anim}${done ? ' done' : ''}`}
      style={{ ['--spot' as string]: theme.spot, ['--glow' as string]: theme.glow }}
    >
      <div className="mark" aria-hidden>{theme.watermark}</div>
      {done && <div className="spot" aria-hidden />}
      {done && <Confetti />}
      <div className="emoji" aria-hidden>{a.emoji}</div>
      <h2 className="serif gold-text title">{a.title}</h2>
      {!done && <p className="crit">{def.crit}</p>}

      <div className="award-body">
        {!done && phase >= 1 && <p className="who">수상자는…</p>}
        {!done && phase >= 2 && <div className="drum" aria-hidden>🥁</div>}
        {done && (
          <>
            <Trophy />
            <div className="serif winner gold-text" style={{ fontSize: `${nameSize(label)}cqw` }}>{label}</div>
            {tiedCount > 1 && <p className="co">공동 수상</p>}
            <div className="stat" aria-label={text}>
              <span className="num gold-text">{count}</span>
              <span className="unit">{a.unit}</span>
            </div>
            {a.detail && <p className="detail">{a.detail}</p>}
            <p className="toast">{def.toast(label, text)}</p>
            {a.special && <p className="special">{a.special}</p>}
            {runnersUp.length > 0 && (
              <div className="runners">
                {runnersUp.map((e, i) => (
                  <span key={e.sender}>{tiedCount + i + 1}위 {short(e.sender, 12)} {valueText(a, e.value).text}</span>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ── 스토리 뷰어 ───────────────────────── */
export default function Ceremony({ stats, ai, onRestart, onYear }: { stats: ChatStats; ai: AiResult | null; onRestart: () => void; onYear: (y: number) => void }) {
  const cards = useMemo<CardDef[]>(() => {
    const list: CardDef[] = [{ k: 'open' }];
    if (stats.busiestDay) list.push({ k: 'busiest' });
    list.push({ k: 'heat' });
    if (stats.topWords.length) list.push({ k: 'words' });
    if (stats.events.length) list.push({ k: 'events' });
    if (stats.quiet) list.push({ k: 'quiet' });
    if (stats.streak) list.push({ k: 'streak' });
    const won = stats.awards.filter((a) => a.winner) as (Award & { winner: NonNullable<Award['winner']> })[];
    const person = won.filter((a) => AWARD_BY_ID.get(a.id)?.spreadable);
    const relation = won.filter((a) => !AWARD_BY_ID.get(a.id)?.spreadable);
    for (const a of person) list.push({ k: 'award', a });
    for (const a of relation) list.push({ k: 'award', a });
    if (stats.graph) list.push({ k: 'graph' });
    stats.personas.forEach((_, i) => list.push({ k: 'persona', i }));
    // AI 카드는 결과가 있을 때만 들어간다 (키 없음·호출 실패 시 조용히 빠짐)
    if (ai?.quotes.length) {
      list.push({ k: 'quotes', items: ai.quotes.slice(0, 3), offset: 0 });
      if (ai.quotes.length > 3) list.push({ k: 'quotes', items: ai.quotes.slice(3, 5), offset: 3 });
    }
    if (ai?.titles.length) list.push({ k: 'titles', items: ai.titles });
    list.push({ k: 'end' });
    return list;
  }, [stats, ai]);

  const [idx, setIdx] = useState(0);
  const skipRef: SkipRef = useRef(null);

  const next = useCallback(() => {
    if (skipRef.current) { skipRef.current(); return; } // 시상 연출 중에는 먼저 공개
    setIdx((i) => Math.min(i + 1, cards.length - 1));
  }, [cards.length]);
  const prev = useCallback(() => setIdx((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  const card = cards[idx];
  return (
    <div
      className="screen story"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if ((e.clientX - r.left) / r.width < 0.3) prev();
        else next();
      }}
    >
      <div className="bars" aria-hidden>
        {cards.map((_, i) => <i key={i} className={i < idx ? 'on' : i === idx ? 'cur' : ''} />)}
      </div>
      {card.k === 'open' && <Opening key={idx} s={stats} onYear={onYear} />}
      {card.k === 'busiest' && <Busiest key={idx} s={stats} />}
      {card.k === 'heat' && <Heat key={idx} s={stats} />}
      {card.k === 'words' && <Words key={idx} s={stats} />}
      {card.k === 'events' && <Events key={idx} items={stats.events} />}
      {card.k === 'quiet' && stats.quiet && <Quiet key={idx} q={stats.quiet} />}
      {card.k === 'streak' && stats.streak && <StreakCard key={idx} s={stats.streak} />}
      {card.k === 'graph' && stats.graph && <GraphCard key={idx} g={stats.graph} />}
      {card.k === 'persona' && <PersonaCard key={idx} p={stats.personas[card.i]} stats={stats} />}
      {card.k === 'award' && <AwardCard key={idx} a={card.a} skipRef={skipRef} />}
      {card.k === 'quotes' && <Quotes key={idx} items={card.items} offset={card.offset} />}
      {card.k === 'titles' && <Titles key={idx} items={card.items} />}
      {card.k === 'end' && <Ending key={idx} s={stats} onReplay={() => setIdx(0)} onRestart={onRestart} />}
    </div>
  );
}
