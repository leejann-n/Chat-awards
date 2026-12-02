'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { device, effectiveSound, getDevice, getShotHandler, useDevice, VOLUME_STEPS } from '@/lib/device';
import { reducedMotion } from '@/lib/motion';
import { renderStoryPng, shareOrSave } from '@/lib/share';
import * as sfx from '@/lib/sfx';
import StageBackdrop from './StageBackdrop';
import ThemeBg from './ThemeBg';

const COMBO_MS = 500; // 전원 + 음량 다운을 이 안에 연달아 누르면 스크린샷
const HINT_KEY = 'kakao-recap-hint-seen';
const CAPTURE_EXCLUDE = '.bars, .hud, .tap-hint, .confetti, .fireworks, .save-note, .statusbar, .island, .vol, .glare, .shot-flash, .shot-thumb';

/* ── 상태바 아이콘 (원본 도형, 특정 브랜드와 무관) ── */
function Signal() {
  return (
    <svg viewBox="0 0 18 12" width="1.5em" height="1em" aria-hidden>
      {[0, 1, 2, 3].map((i) => <rect key={i} x={i * 4.6} y={9 - i * 3} width="3" height={3 + i * 3} rx="0.8" fill="currentColor" />)}
    </svg>
  );
}
function Wifi() {
  return (
    <svg viewBox="0 0 18 13" width="1.4em" height="1em" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M1.5 4.6a11.5 11.5 0 0 1 15 0" /><path d="M4.4 7.6a7.2 7.2 0 0 1 9.2 0" /><path d="M7.3 10.5a3 3 0 0 1 3.4 0" />
      <circle cx="9" cy="12" r="0.6" fill="currentColor" />
    </svg>
  );
}
function Battery({ level }: { level: number }) {
  const low = level <= 20;
  return (
    <span className="batt" aria-label={`배터리 ${level}%`}>
      <svg viewBox="0 0 26 12" width="2.3em" height="1em" aria-hidden>
        <rect x="0.7" y="0.7" width="22" height="10.6" rx="3.2" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
        <rect x="2.3" y="2.3" width={Math.max(1.5, (19 * level) / 100)} height="7.4" rx="1.9" fill={low ? '#ff5b5b' : 'currentColor'} style={{ transition: 'width 1s' }} />
        <rect x="24" y="4" width="1.8" height="4" rx="0.9" fill="currentColor" fillOpacity="0.55" />
      </svg>
    </span>
  );
}

function SpeakerIcon({ level, muted }: { level: number; muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.6L12.5 5v14L7.6 14.5H4z" fill="currentColor" stroke="none" />
      {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : (
        <>
          {level >= 1 && <path d="M15.8 9.6a3.6 3.6 0 0 1 0 4.8" />}
          {level >= 3 && <path d="M18.3 7.4a6.8 6.8 0 0 1 0 9.2" />}
        </>
      )}
    </svg>
  );
}

export default function Device({ children, overlay }: { children: React.ReactNode; overlay?: React.ReactNode }) {
  const theme = useDevice((s) => s.theme);
  const screen = useDevice((s) => s.screen);
  const live = useDevice((s) => s.live);
  const progress = useDevice((s) => s.progress);
  const announce = useDevice((s) => s.announceText);
  const announceId = useDevice((s) => s.announceId);
  const volume = useDevice((s) => s.volume);
  const volTick = useDevice((s) => s.volTick);
  const sound = useDevice(effectiveSound);

  const phoneRef = useRef<HTMLDivElement>(null);
  const deviceRef = useRef<HTMLDivElement>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [thumb, setThumb] = useState<{ id: number; url: string } | null>(null);
  const [hint, setHint] = useState(false);
  const busy = useRef(false);
  const last = useRef<{ kind: 'power' | 'vol'; t: number; undo: () => void } | null>(null);
  const [down, setDown] = useState<string>(''); // 키보드 단축키로 누른 버튼도 눌리는 모습을 보여준다
  const downTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressed = useCallback((name: string) => {
    setDown(name);
    if (downTimer.current) clearTimeout(downTimer.current);
    downTimer.current = setTimeout(() => setDown(''), 170);
  }, []);

  /* ── 스크린샷: 흰 번쩍 + 찰칵 + 기존 카드 저장 + 왼쪽 아래 썸네일 ── */
  const screenshot = useCallback(async () => {
    if (busy.current || getDevice().screen === 'off') return;
    busy.current = true;
    setFlashKey((k) => k + 1);
    sfx.shutter();
    try {
      const handler = getShotHandler();
      let blob: Blob | null;
      if (handler) blob = await handler(); // 시상식 화면의 "이 카드 저장"
      else {
        const phone = phoneRef.current;
        blob = phone ? await renderStoryPng(phone, { exclude: CAPTURE_EXCLUDE, snapRoot: phone }) : null;
        if (blob) await shareOrSave(blob, `시상식-스크린샷-${Date.now()}.png`, '시상식 스크린샷');
      }
      if (blob) {
        const url = URL.createObjectURL(blob);
        setThumb((old) => { if (old) URL.revokeObjectURL(old.url); return { id: Date.now(), url }; });
      }
    } catch {
      /* 저장 실패 안내는 저장 기능 쪽에서 한다 */
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!thumb) return;
    const t = setTimeout(() => { setThumb(null); URL.revokeObjectURL(thumb.url); }, 3000);
    return () => clearTimeout(t);
  }, [thumb]);

  /* ── 물리 버튼 ── */
  const dismissHint = useCallback(() => setHint(false), []);
  const onPower = () => {
    dismissHint();
    const now = performance.now();
    const l = last.current;
    if (l?.kind === 'vol' && now - l.t < COMBO_MS) { l.undo(); last.current = null; void screenshot(); return; }
    const prev = getDevice().screen;
    device.power();
    last.current = { kind: 'power', t: now, undo: () => device.setScreen(prev) };
  };
  const onVolUp = () => { dismissHint(); last.current = null; device.volumeUp(); };
  const onVolDown = () => {
    dismissHint();
    const now = performance.now();
    const l = last.current;
    if (l?.kind === 'power' && now - l.t < COMBO_MS) { l.undo(); last.current = null; void screenshot(); return; }
    const before = getDevice();
    device.volumeDown();
    last.current = { kind: 'vol', t: now, undo: () => device.restoreVolume(before.volume, before.soundOn) };
  };
  // 마우스·터치는 누르는 순간 반응(조합 판정에 필요), 키보드로 눌렀을 때(click의 detail===0)만 click으로 처리

  /* ── 키보드: ↑↓ 볼륨, P 전원, S 스크린샷 ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable || t.closest?.('[role="listbox"]'))) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup') { e.preventDefault(); pressed('up'); onVolUp(); }
      else if (k === 'arrowdown') { e.preventDefault(); pressed('down'); onVolDown(); }
      else if (k === 'p') { pressed('power'); onPower(); }
      else if (k === 's') { pressed('power'); void screenshot(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ── 처음 방문 말풍선 (한 번만) ── */
  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(HINT_KEY) === '1'; } catch { /* 저장소 차단: 보여주지 않는다 */ }
    if (seen) return;
    const show = setTimeout(() => { setHint(true); try { localStorage.setItem(HINT_KEY, '1'); } catch { /* 무시 */ } }, 2200);
    const hide = setTimeout(() => setHint(false), 11000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, []);

  /* ── 유리 반사: 마우스 위치에 따라 살짝 움직인다 ── */
  useEffect(() => {
    if (reducedMotion()) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = deviceRef.current;
        if (!el) return;
        el.style.setProperty('--gx', String(((e.clientX / window.innerWidth) * 2 - 1).toFixed(3)));
        el.style.setProperty('--gy', String(((e.clientY / window.innerHeight) * 2 - 1).toFixed(3)));
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);

  const level = Math.round(100 - progress * 36); // 진행될수록 배터리가 조금씩 줄어든다
  const islandMode = announce ? 'alert' : live ? 'live' : 'idle';

  return (
    <main className="hall" data-part={theme} data-screen={screen}>
      <StageBackdrop />

      <div className="device" ref={deviceRef}>
        <span className="sbtn sb-silent" aria-hidden />
        <button type="button" className={`sbtn sb-up${down === 'up' ? ' down' : ''}`} aria-label="음량 올리기 (↑)" title="음량 올리기 (↑)" onPointerDown={(e) => { if (e.button === 0) onVolUp(); }} onClick={(e) => { if (e.detail === 0) onVolUp(); }} />
        <button type="button" className={`sbtn sb-down${down === 'down' ? ' down' : ''}`} aria-label="음량 내리기 (↓)" title="음량 내리기 (↓) · 전원과 함께 누르면 스크린샷" onPointerDown={(e) => { if (e.button === 0) onVolDown(); }} onClick={(e) => { if (e.detail === 0) onVolDown(); }} />
        <button type="button" className={`sbtn sb-power${down === 'power' ? ' down' : ''}`} aria-label="전원 (P)" title="전원 (P) · 음량 내리기와 함께 누르면 스크린샷" onPointerDown={(e) => { if (e.button === 0) onPower(); }} onClick={(e) => { if (e.detail === 0) onPower(); }} />

        {hint && (
          <>
            <p className="hint hl" role="note">눌러보세요! <small>소리 · 음량</small></p>
            <p className="hint hr" role="note">전원 + 음량↓<small>= 스크린샷 📸</small></p>
          </>
        )}

        <div className="bezel">
          <div className="phone" ref={phoneRef} data-off={screen === 'off' ? '1' : undefined}>
            <div className="panel">
              <ThemeBg />
              <div className="viewport">{children}</div>
              {overlay}
            </div>

            <div className={`statusbar${announce ? ' quiet' : ''}`} aria-hidden>
              <span className="sb-time">23:59</span>
              <span className="sb-right"><Signal /><Wifi /><Battery level={level} /></span>
            </div>

            <div className={`island ${islandMode}`} role="status" aria-live="polite">
              <span className="isl-cam" aria-hidden />
              {islandMode === 'live' && <span className="isl-txt"><i className="rec" aria-hidden />LIVE · {live}</span>}
              {islandMode === 'alert' && <span className="isl-txt" key={announceId}>{announce}</span>}
            </div>

            {volTick > 0 && (
              <div className="vol" key={volTick} role="status" aria-label={`음량 ${volume * 20}%`}>
                <div className="vol-track">
                  <i style={{ height: `${(volume / VOLUME_STEPS) * 100}%` }} />
                  {Array.from({ length: VOLUME_STEPS - 1 }, (_, i) => <b key={i} style={{ bottom: `${((i + 1) / VOLUME_STEPS) * 100}%` }} />)}
                </div>
                <span className={`vol-ico${sound ? '' : ' muted'}`}><SpeakerIcon level={volume} muted={!sound} /></span>
                <small>{sound ? `${volume * 20}%` : '음소거'}</small>
              </div>
            )}

            {flashKey > 0 && <i key={flashKey} className="shot-flash" aria-hidden />}
            {thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={thumb.id} className="shot-thumb" src={thumb.url} alt="방금 찍은 스크린샷" />
            )}
            <div className="glare" aria-hidden />
          </div>
        </div>
        <div className="dev-shadow" aria-hidden />
      </div>
    </main>
  );
}
