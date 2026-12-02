'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChatStats } from '@/lib/model';
import { candidatesFor, roomLabel } from '@/lib/broadcast';
import { device } from '@/lib/device';
import { reducedMotion } from '@/lib/motion';
import { fmt, short } from '@/lib/copy';
import Snow from './Snow';

type IconKind = 'chat' | 'live' | 'news' | 'mic';

// 알림 아이콘: 이 앱 자체의 원본 도형 (메신저나 다른 서비스의 로고를 쓰지 않는다)
function AppIcon({ kind }: { kind: IconKind }) {
  return (
    <span className={`lk-icon i-${kind}`} aria-hidden>
      <svg viewBox="0 0 24 24" width="62%" height="62%" fill="currentColor">
        {kind === 'live' && <path d="M7 3h10v2.5a5 5 0 0 1-3.6 4.8V13h2.6v2H8v-2h2.6v-2.7A5 5 0 0 1 7 5.5zM5 4.5h1.6v3.2A2.4 2.4 0 0 1 5 5.4zm13.4 0V5.4a2.4 2.4 0 0 1-1.6 2.3V4.5zM9 17h6v2H9z" />}
        {kind === 'chat' && <path d="M12 3.5c4.7 0 8.5 3 8.5 6.8s-3.8 6.8-8.5 6.8c-.9 0-1.7-.1-2.5-.3L5.2 19.5l.9-3.4C4.6 14.9 3.5 12.7 3.5 10.3 3.5 6.5 7.3 3.5 12 3.5z" />}
        {kind === 'news' && <path d="M4 5h13v14H6.5A2.5 2.5 0 0 1 4 16.5zm14.5 3H20v8.5a2.5 2.5 0 0 1-2.5 2.5H17V8zM6.5 8v2h8V8zm0 3.4v1.4h8v-1.4zm0 2.6v1.4H12V14z" />}
        {kind === 'mic' && <path d="M12 3a3.2 3.2 0 0 1 3.2 3.2v4.6a3.2 3.2 0 0 1-6.4 0V6.2A3.2 3.2 0 0 1 12 3zm-5.5 7.4h1.6a3.9 3.9 0 0 0 7.8 0h1.6a5.5 5.5 0 0 1-4.6 5.4V19h-1.8v-3.2a5.5 5.5 0 0 1-4.6-5.4z" />}
      </svg>
    </span>
  );
}

interface Note { icon: IconKind; app: string; time: string; title: string; body: string }

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 실제 단톡방 데이터로 알림을 만든다 (가장 많이 말한 사람의 실제 메시지, 후보 수, 가장 시끄러웠던 날) */
function notesFor(stats: ChatStats, room: string): Note[] {
  const label = roomLabel(room);
  const top = stats.people[0];
  const cands = candidatesFor(stats);
  const total = cands.list.length + cands.more;
  const pool = stats.speechCandidates.chatter ?? (stats.speeches.chatter ? [stats.speeches.chatter] : []);
  const msg = [...pool].map((c) => c.text.replace(/\s+/g, ' ')).sort((a, b) => a.length - b.length).find((t) => t.length >= 4 && t.length <= 30)
    ?? pool[0]?.text.replace(/\s+/g, ' ').slice(0, 28);
  const notes: Note[] = [];
  if (top && msg) notes.push({ icon: 'chat', app: '대화', time: '3분 전', title: short(label, 14), body: `${short(top.name, 8)}: ${msg}` });
  if (stats.busiestDay) {
    const [, m, d] = stats.busiestDay.date.split('-').map(Number);
    notes.push({ icon: 'news', app: '속보', time: '2분 전', title: '올해 가장 시끄러웠던 날', body: `${m}월 ${d}일, 하루에 메시지 ${fmt(stats.busiestDay.count)}개가 오갔습니다` });
  }
  notes.push({ icon: 'mic', app: '시상식 중계', time: '1분 전', title: '🎤 사회자가 무대에 올랐습니다', body: '오프닝 멘트를 준비하고 있습니다' });
  if (total > 0) notes.push({ icon: 'live', app: '시상식 중계', time: '1분 전', title: `🏆 후보 ${total}명이 레드카펫에 도착했습니다`, body: cands.list.slice(0, 3).map((c) => short(c.name, 6)).join(', ') + (total > 3 ? ' 외' : '') });
  notes.push({ icon: 'live', app: '시상식 중계', time: '지금', title: `📢 ${short(label, 12)} ${stats.year} 시상식이 곧 시작됩니다`, body: '아래로 밀어서 입장하세요' });
  return notes.slice(-5);
}

const STAGGER_MS = [900, 2000, 3100, 4200, 5300];

export default function Lock({ stats, room, onUnlock, onGone }: {
  stats: ChatStats; room: string; onUnlock: () => void; onGone: () => void;
}) {
  const notes = useMemo(() => notesFor(stats, room), [stats, room]);
  const reduce = reducedMotion();
  const [shown, setShown] = useState(reduce ? notes.length : 0);
  const [leaving, setLeaving] = useState(false);
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const start = useRef(0); // 드래그를 시작한 x
  const [max, setMax] = useState(1); // 썸이 움직일 수 있는 최대 거리

  useEffect(() => {
    device.setTheme('lock');
    device.setLive('');
  }, []);

  useEffect(() => {
    if (reduce) return;
    const timers = notes.map((_, i) => setTimeout(() => setShown((s) => Math.max(s, i + 1)), STAGGER_MS[i + (5 - notes.length)] ?? 900 + i * 1100));
    return () => timers.forEach(clearTimeout);
  }, [notes, reduce]);

  const unlock = () => {
    if (leaving) return;
    setLeaving(true);
    setDx(max);
    onUnlock();
    setTimeout(onGone, reduce ? 50 : 750);
  };

  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const t = track.current;
    if (!t || leaving) return;
    const r = t.getBoundingClientRect();
    const thumbW = e.currentTarget.getBoundingClientRect().width;
    start.current = e.clientX - dx;
    setMax(Math.max(1, r.width - thumbW - 8));
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    setDx(Math.min(max, Math.max(0, e.clientX - start.current)));
  };
  const onUp = () => {
    if (!drag) return;
    setDrag(false);
    if (dx >= max * 0.82) unlock();
    else setDx(0);
  };

  // 그 해 12월 31일의 요일
  const date = new Date(stats.year, 11, 31);
  const ratio = max > 1 ? dx / max : 0;

  return (
    <div className={`lock${leaving ? ' leaving' : ''}`} role="region" aria-label="잠금화면">
      <div className="lk-sky" aria-hidden><i className="moon" /><i className="aurora" /></div>
      <div className="lk-hills" aria-hidden />
      <Snow className="lk-snow" count={90} speed={1} maxSize={3} alpha={0.9} />

      <header className="lk-head">
        <svg className="lk-lockico" viewBox="0 0 16 20" width="1em" height="1.2em" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <rect x="2" y="8.5" width="12" height="9.5" rx="2.4" fill="currentColor" stroke="none" /><path d="M4.8 8.5V6a3.2 3.2 0 0 1 6.4 0v2.5" />
        </svg>
        <p className="lk-date">{date.getMonth() + 1}월 {date.getDate()}일 {WEEK[date.getDay()]}요일</p>
        <p className="lk-time num" aria-label="23시 59분">23<span className="colon">:</span>59</p>
      </header>

      <ul className="lk-notes" aria-live="polite">
        {[...notes].reverse().map((n, ri) => {
          const i = notes.length - 1 - ri;
          return (
            <li key={i} className={i < shown ? 'in' : ''}>
              <div className="lk-note">
                <AppIcon kind={n.icon} />
                <div className="lk-body">
                  <p className="lk-top"><span>{n.app}</span><time>{n.time}</time></p>
                  <p className="lk-title">{n.title}</p>
                  <p className="lk-text">{n.body}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="lk-slide" ref={track} style={{ ['--p' as string]: ratio }}>
        <span className="lk-slide-text" style={{ opacity: Math.max(0, 1 - ratio * 1.6) }}>밀어서 시상식 입장</span>
        <button
          type="button"
          className={`lk-thumb${drag ? ' drag' : ''}`}
          style={{ transform: `translateX(${dx}px)`, transition: drag ? 'none' : 'transform 0.35s cubic-bezier(.3,1.3,.5,1)' }}
          aria-label="밀어서 시상식 입장 (Enter 키로도 입장)"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); unlock(); } }}
        >
          <svg viewBox="0 0 24 24" width="56%" height="56%" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h13M13 6l6 6-6 6" /></svg>
        </button>
      </div>
      <i className="lk-home" aria-hidden />
    </div>
  );
}
