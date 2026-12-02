'use client';

import { useEffect, useState } from 'react';
import type { ChatStats } from '@/lib/model';
import { roomLabel, type Candidate, type CreditRow } from '@/lib/broadcast';
import { fmt, short } from '@/lib/copy';
import { reducedMotion } from '@/lib/motion';
import * as sfx from '@/lib/sfx';

/* ── 오프닝: 무대 커튼이 열리며 타이틀 ───────────────── */
function roomSize(label: string): number {
  const n = [...label].length;
  return n <= 4 ? 17 : n <= 7 ? 13.5 : n <= 10 ? 10.5 : n <= 14 ? 9 : 7.4;
}

export function Curtain({ s, room, onYear }: { s: ChatStats; room: string; onYear: (y: number) => void }) {
  const label = roomLabel(room);
  useEffect(() => {
    const t = setTimeout(() => { sfx.whoosh(); sfx.fanfare(); }, 650);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="screen card curtain-card">
      <div className="c-stage" aria-hidden />
      <div className="c-title">
        <p className="c-year num gold-text">{s.year}</p>
        <h1 className="serif gold-text c-room" style={{ fontSize: `${roomSize(label)}cqw` }}>{label}</h1>
        <p className="serif c-sub">대상 시상식</p>
        <p className="c-live"><i aria-hidden />지금부터 생중계합니다</p>
      </div>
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
      <div className="valance" aria-hidden />
      <div className="curtain l" aria-hidden />
      <div className="curtain r" aria-hidden />
      <p className="tap-hint">화면을 탭하면 다음으로 넘어갑니다</p>
    </div>
  );
}

/* ── 후보 입장: 레드카펫 위를 한 명씩 ───────────────── */
export const ENTRANCE_MS = 1750;

export function entranceDuration(n: number): number {
  return (n + 1) * ENTRANCE_MS + 900;
}

export function Entrance({ list, more }: { list: Candidate[]; more: number }) {
  const reduce = reducedMotion();
  const [i, setI] = useState(0); // list.length 번째 = "외 N명" 장면
  const total = list.length + (more > 0 ? 1 : 0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setI((x) => Math.min(x + 1, total)), ENTRANCE_MS);
    return () => clearInterval(id);
  }, [reduce, total]);

  useEffect(() => {
    if (!reduce && i < total) sfx.applause(900, 0.45);
  }, [i, reduce, total]);

  if (reduce) {
    return (
      <div className="screen card">
        <p className="serif gold-text" style={{ fontSize: '8cqw' }}>오늘의 후보들</p>
        <ul className="cand-static">
          {list.map((c) => <li key={c.name}><b className="serif">{short(c.name, 10)}</b><span>{c.epithet}</span></li>)}
          {more > 0 && <li><b className="serif">외 {more}명</b></li>}
        </ul>
      </div>
    );
  }

  const done = i >= total;
  const cur = list[i];
  return (
    <div className="screen card entrance">
      <div className="floor" aria-hidden><i /><i /><i /></div>
      <div className="beams" aria-hidden><i /><i /></div>
      <p className="ent-head serif">오늘의 후보가 입장합니다</p>
      {!done && (
        <div className="walker" key={i}>
          {cur ? (
            <>
              <div className="flash" aria-hidden />
              <div className="serif gold-text w-name" style={{ fontSize: `${[...cur.name].length <= 4 ? 17 : [...cur.name].length <= 8 ? 12 : 8.5}cqw` }}>{short(cur.name, 14)}</div>
            </>
          ) : (
            <div className="serif gold-text w-name" style={{ fontSize: '12cqw' }}>외 {more}명</div>
          )}
        </div>
      )}
      {!done && cur && (
        <div className="lower-third" key={`lt${i}`}>
          <span className="lt-tag">후보 {i + 1}<small>/{list.length}</small></span>
          <span className="lt-body">
            <b className="serif">{short(cur.name, 12)}</b>
            <em>{cur.epithet}</em>
          </span>
        </div>
      )}
      {done && <p className="ent-done serif">후보 입장이 모두 끝났습니다</p>}
      <div className="ent-roll" aria-hidden>
        {list.map((c, k) => <i key={c.name} className={k < i ? 'on' : k === i ? 'cur' : ''} />)}
      </div>
    </div>
  );
}

/* ── 전환 화면: "잠시 후 2부가 시작됩니다" ──────────── */
export function Interlude({ part, title, sub, auto, onAuto }: { part: string; title: string; sub: string; auto: boolean; onAuto: () => void }) {
  useEffect(() => {
    sfx.chime();
    if (!auto) return;
    const t = setTimeout(onAuto, reducedMotion() ? 900 : 2700);
    return () => clearTimeout(t);
  }, [auto, onAuto]);
  return (
    <div className="screen card interlude">
      <p className="il-small">잠시 후</p>
      <p className="serif il-part gold-text">{part}</p>
      <h2 className="serif il-title">{title}</h2>
      <p className="il-sub">{sub}</p>
      <div className="il-bar" aria-hidden><i /></div>
      <p className="il-cm">잠시 후 계속됩니다</p>
    </div>
  );
}

/* ── 엔딩 크레딧: 영화처럼 이름과 기록이 올라간다 ───── */
export function creditsDuration(rows: number): number {
  return Math.min(70, Math.max(22, 14 + rows * 2.6));
}

export function Credits({ s, room, rows, more, grand, onEnd }: {
  s: ChatStats; room: string; rows: CreditRow[]; more: number; grand?: string; onEnd: () => void;
}) {
  const reduce = reducedMotion();
  const dur = creditsDuration(rows.length);
  return (
    <div className={`screen credits${reduce ? ' static' : ''}`} onClick={reduce ? (e) => e.stopPropagation() : undefined}>
      <div className="roll" style={{ ['--dur' as string]: `${dur}s` }} onAnimationEnd={onEnd}>
        <p className="cr-small">{s.year}</p>
        <h2 className="serif gold-text cr-title">{roomLabel(room)}<br />대상 시상식</h2>
        {grand && (
          <>
            <p className="cr-role">올해의 대상</p>
            <p className="serif gold-text cr-grand">{short(grand, 12)}</p>
          </>
        )}
        <p className="cr-role">출연</p>
        {rows.map((r) => (
          <div className="cr-row" key={r.name}>
            <b className="serif">{short(r.name, 12)}</b>
            <span>{r.honors.length ? r.honors.join(' · ') : '조연상 수상 예정'}</span>
            <small>메시지 {fmt(r.msgs)}개</small>
          </div>
        ))}
        {more > 0 && <p className="cr-role">그 밖의 출연자 {more}명</p>}
        <p className="cr-role">특별 출연</p>
        <p className="serif cr-line">ㅋ {fmt(s.totalK)}개</p>
        <p className="cr-role">촬영</p>
        <p className="serif cr-line">총 {fmt(s.totalMessages)}개의 메시지</p>
        <p className="cr-role">제작</p>
        <p className="serif cr-line">{s.year} 단톡방 대상 시상식 위원회</p>
        <p className="cr-fine">이 방송에 쓰인 대화는<br />이 기기 안에서만 분석되었습니다</p>
        <p className="cr-end serif gold-text">— 끝 —</p>
      </div>
    </div>
  );
}
