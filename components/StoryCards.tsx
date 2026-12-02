'use client';

import type { ChatStats, EventDay, Graph, Persona, QuietSpell, Streak } from '@/lib/model';
import { fmt, short } from '@/lib/copy';
import type { AiEventTitle } from '@/lib/ai';

const md = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const clock = (d: Date) => {
  const h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/* ── 올해의 사건: 호외 신문 ──────────────── */
const stripDate = (t: string) => t.replace(/^\s*\d+월\s*\d+일\s*[—–:-]\s*/, '');

export function Events({ items, ai }: { items: EventDay[]; ai?: { titles: Map<string, AiEventTitle>; loading: boolean } }) {
  const year = items[0]?.date.slice(0, 4);
  return (
    <div className="screen card paper-card">
      <article className="sheet">
        <header className="np-mast">
          <span className="np-extra serif" aria-hidden>號外</span>
          <div>
            <p className="np-name serif">단톡방 일보</p>
            <p className="np-ed">{year}년 특집 · 올해의 사건</p>
          </div>
        </header>
        <div className="np-rule" aria-hidden />
        <h2 className="np-headline serif">
          {ai?.loading ? '사건 제목을 짓는 중…' : <>평소보다 유독 시끄러웠던 날 <span style={{ whiteSpace: 'nowrap' }}>TOP {items.length}</span></>}
        </h2>
        <ol className="np-list">
          {items.map((e, i) => {
            const t = ai?.titles.get(e.date);
            return (
              <li key={e.date} style={{ animationDelay: `${0.4 + i * 0.3}s` }}>
                <span className="np-no serif" aria-hidden>{i + 1}</span>
                <div className="np-art">
                  <p className="np-dateline">
                    <b>{md(e.date)}</b> {WEEK[new Date(`${e.date}T00:00:00`).getDay()]}요일 · {fmt(e.count)}개 · 평소의 {e.ratio}배
                  </p>
                  {t ? (
                    <>
                      <h3 className={`np-title serif${t.confident ? '' : ' plain'}`}>{stripDate(t.title)}</h3>
                      <p className="np-by">{t.summary}</p>
                    </>
                  ) : (
                    <p className="np-by">제일 많이 말한 사람 <b>{short(e.topSpeaker.name, 8)}</b> ({e.topSpeaker.count}개)</p>
                  )}
                  {e.words.length > 0 && <p className="np-tags">{e.words.map((w) => <i key={w}>#{short(w, 8)}</i>)}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </article>
    </div>
  );
}

/* ── 가장 조용했던 기간 ─────────────────── */
export function Quiet({ q }: { q: QuietSpell }) {
  const pct = Math.max(3, Math.round((q.count / Math.max(1, q.normalWeek)) * 100));
  return (
    <div className="screen card paper-card quiet">
      <article className="sheet">
        <header className="np-mast">
          <span className="np-extra serif" aria-hidden>속보</span>
          <div>
            <p className="np-name serif">단톡방 일보</p>
            <p className="np-ed">한파 특보</p>
          </div>
        </header>
        <div className="np-rule" aria-hidden />
        <div className="flake rise" aria-hidden>❄️</div>
        <p className="np-headline serif rise" style={{ animationDelay: '0.2s' }}>단톡방이 가장 조용했던 기간은</p>
        <div className="serif date-big np-big rise" style={{ animationDelay: '0.5s' }}>{q.label}</div>
        <p className="np-by lead rise" style={{ animationDelay: '0.9s' }}>
          {md(q.start)} ~ {md(q.end)}, 단톡방에 찬바람이 불었습니다
        </p>
        <div className="compare np-compare rise" style={{ animationDelay: '1.3s' }}>
          <div><span>평소 한 주</span><i style={{ ['--w' as string]: '100%' }} /><b>{fmt(q.normalWeek)}개</b></div>
          <div className="cold"><span>이 주</span><i style={{ ['--w' as string]: `${pct}%` }} /><b>{fmt(q.count)}개</b></div>
        </div>
      </article>
    </div>
  );
}

/* ── 가장 길게 이어진 대화 ───────────────── */
export function StreakCard({ s }: { s: Streak }) {
  const h = Math.floor(s.minutes / 60), m = s.minutes % 60;
  const day = `${s.start.getMonth() + 1}월 ${s.start.getDate()}일`;
  return (
    <div className="screen card">
      <p className="serif rise" style={{ fontSize: '5.4cqw', fontWeight: 600 }}>가장 길게 이어진 대화</p>
      <div className="serif gold-text rise streak-big" style={{ animationDelay: '0.3s' }}>
        {h > 0 && <>{h}<small>시간</small></>} {m > 0 && <>{m}<small>분</small></>}
      </div>
      <p className="rise" style={{ fontSize: '4cqw', animationDelay: '0.7s' }}>
        {day} {clock(s.start)} ~ {clock(s.end)}
      </p>
      <p className="small dim rise" style={{ animationDelay: '1s' }}>
        30분 넘는 침묵 없이 {fmt(s.messages)}개의 메시지, {s.people}명이 이어 갔습니다
      </p>
      <div className="pulse" aria-hidden>{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.06}s` }} />)}</div>
    </div>
  );
}

/* ── 관계 그래프 ───────────────────────── */
export function GraphCard({ g }: { g: Graph }) {
  const n = g.nodes.length;
  const maxMsgs = Math.max(...g.nodes.map((x) => x.msgs), 1);
  const maxW = Math.max(...g.edges.map((e) => e.w), 1);
  const pos = g.nodes.map((_, i) => {
    const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + Math.cos(ang) * 33, y: 50 + Math.sin(ang) * 33, ang };
  });
  const rad = (msgs: number) => 4.2 + 6.8 * Math.sqrt(msgs / maxMsgs);
  const isPair = (a: number, b: number) => g.pair?.[0] === a && g.pair?.[1] === b;
  const edges = [...g.edges].sort((x, y) => x.w - y.w); // 굵은 선이 위에 오도록
  return (
    <div className="screen card">
      <p className="serif gold-text rise" style={{ fontSize: '7.4cqw' }}>우리 단톡방 관계도</p>
      <svg className="graph" viewBox="-12 -8 124 116" role="img" aria-label="사람 사이의 반응 관계 그래프">
        {edges.map((e, i) => {
          const pa = pos[e.a], pb = pos[e.b];
          const gold = isPair(e.a, e.b);
          return (
            <line
              key={`${e.a}-${e.b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
              className={`edge${gold ? ' gold' : ''}`}
              strokeWidth={0.35 + 5.2 * Math.pow(e.w / maxW, 0.8)}
              pathLength={1}
              style={{ animationDelay: `${0.4 + i * 0.06}s` }}
            />
          );
        })}
        {g.nodes.map((nd, i) => {
          const p = pos[i];
          const r = rad(nd.msgs);
          const lx = 50 + Math.cos(p.ang) * (33 + r + 3.4);
          const ly = 50 + Math.sin(p.ang) * (33 + r + 3.4);
          const anchor = Math.abs(Math.cos(p.ang)) < 0.25 ? 'middle' : Math.cos(p.ang) > 0 ? 'start' : 'end';
          return (
            <g key={nd.name} className="node" style={{ animationDelay: `${0.15 + i * 0.07}s` }}>
              <circle cx={p.x} cy={p.y} r={r} />
              <text x={lx} y={ly + 1.6} textAnchor={anchor}>{short(nd.name, 6)}</text>
            </g>
          );
        })}
      </svg>
      <p className="small dim rise" style={{ animationDelay: '1.2s' }}>
        원의 크기는 메시지 수, 선의 굵기는 서로 반응한 횟수입니다
        {g.pair && <><br /><span className="gold-text">금색 선: {g.nodes[g.pair[0]].name} & {g.nodes[g.pair[1]].name}</span></>}
        {g.hidden > 0 && <><br />메시지가 많은 {g.nodes.length}명만 그렸습니다 (외 {g.hidden}명)</>}
      </p>
    </div>
  );
}

/* ── 사람별 개성 카드 ───────────────────── */
export function PersonaCard({ p, stats }: { p: Persona; stats: ChatStats }) {
  const maxH = Math.max(...p.hours, 1);
  const peak = p.hours.indexOf(Math.max(...p.hours));
  return (
    <div className="screen card persona">
      <p className="small dim rise">이 사람은 이런 사람입니다</p>
      <h2 className="serif gold-text rise p-name" style={{ animationDelay: '0.15s' }}>{short(p.name, 8)}</h2>
      <p className="small dim rise" style={{ animationDelay: '0.2s' }}>메시지 {fmt(p.msgs)}개 · 전체의 {Math.round((p.msgs / Math.max(1, stats.totalMessages)) * 100)}%</p>

      <section className="p-sec rise" style={{ animationDelay: '0.45s' }}>
        <h3>말버릇</h3>
        {p.phrases.length ? (
          <p className="p-chips">{p.phrases.map((w) => <i key={w}>“{short(w, 10)}”</i>)}</p>
        ) : (
          <p className="dim p-note">딱히 눈에 띄는 말버릇이 없는 무색무취형</p>
        )}
      </section>

      <section className="p-sec rise" style={{ animationDelay: '0.75s' }}>
        <h3>웃음 스타일</h3>
        <p className="p-line"><b className="serif gold-text">{p.laugh.style}</b><span>{p.laugh.desc}</span></p>
      </section>

      <section className="p-sec rise" style={{ animationDelay: '1.05s' }}>
        <h3>활동 시간</h3>
        <div className="p-hours" aria-hidden>
          {p.hours.map((c, h) => (
            <i key={h} className={h === peak ? 'peak' : ''} style={{ height: `${Math.max(4, (c / maxH) * 100)}%` }} />
          ))}
        </div>
        <div className="p-axis" aria-hidden><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
        <p className="p-line"><b className="serif gold-text">{p.chrono.label}</b><span>{p.chrono.desc}</span></p>
      </section>

      {p.initiative && (
        <section className="p-sec rise" style={{ animationDelay: '1.35s' }}>
          <h3>말 걸기 vs 받아치기</h3>
          <div className="p-gauge" aria-hidden>
            <i style={{ width: `${p.initiative.openPct}%` }} />
          </div>
          <div className="p-axis two" aria-hidden><span>먼저 말 걸기 {p.initiative.openPct}%</span><span>받아치기 {p.initiative.respondPct}%</span></div>
          <p className="p-line"><b className="serif gold-text">{p.initiative.label}</b><span>{p.initiative.desc}</span></p>
        </section>
      )}
    </div>
  );
}
