// 효과음: 파일 없이 Web Audio로 직접 합성한다 (박수 · 드럼롤 · 팡파르 · 커튼 · 똑딱).
// 기본값은 꺼짐. 켜는 순간(사용자 클릭)에 AudioContext를 만든다.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let on = false;
let noiseBuf: AudioBuffer | null = null;
let level = 0.6; // 0~1 음량 (기기의 음량 버튼과 연동)
const gainFor = (v: number) => 0.9 * v * v + 0.04 * v; // 낮은 단계도 들리게, 높은 단계는 크게

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = gainFor(level);
  master.connect(ctx.destination);
  // 1초짜리 백색 소음을 한 번 만들어 재사용
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function sfxSupported(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
}
export function sfxOn(): boolean { return on; }

/** 반드시 클릭 같은 사용자 동작 안에서 호출 */
export function setSfx(enabled: boolean) {
  on = enabled;
  if (enabled) {
    const c = ensure();
    void c?.resume();
    if (c) blip(0, 660, 0.09, 0.15); // 켜졌다는 확인음
  } else {
    // 이미 예약된 소리도 끊는다
    if (master && ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.03); }
    setTimeout(() => { if (master && !on) { master.disconnect(); master = null; ctx?.close(); ctx = null; noiseBuf = null; } }, 400);
  }
}

function ready(): AudioContext | null {
  if (!on) return null;
  const c = ensure();
  if (!c || !master) return null;
  master.gain.cancelScheduledValues(c.currentTime);
  master.gain.setValueAtTime(gainFor(level), c.currentTime); // silence()로 줄여 둔 음량을 되돌린다
  if (c.state === 'suspended') void c.resume();
  return c;
}

function noise(c: AudioContext, start: number, dur: number, type: BiquadFilterType, freq: number, q: number, peak: number, attack = 0.005) {
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(start, Math.random() * 0.5);
  src.stop(start + dur + 0.05);
}

function blip(offset: number, freq: number, dur: number, peak: number, type: OscillatorType = 'sine') {
  const c = ensure();
  if (!c || !master) return;
  const t = c.currentTime + offset;
  const o = c.createOscillator();
  o.type = type; o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

/** 금관악기 느낌: 톱니파 + 로우패스 + 약한 비브라토 */
function brass(c: AudioContext, start: number, freq: number, dur: number, peak: number) {
  for (const detune of [-6, 6]) {
    const o = c.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = detune;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(500, start);
    lp.frequency.linearRampToValueAtTime(2600, start + 0.09);
    lp.frequency.exponentialRampToValueAtTime(1200, start + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.04);
    g.gain.setValueAtTime(peak * 0.8, start + Math.max(0.05, dur - 0.12));
    g.gain.linearRampToValueAtTime(0, start + dur);
    o.connect(lp).connect(g).connect(master!);
    o.start(start); o.stop(start + dur + 0.05);
  }
}

/** 박수: 짧은 소음 펄스를 촘촘하게 흩뿌리고 서서히 줄인다 */
export function applause(ms = 2600, intensity = 1) {
  const c = ready();
  if (!c) return;
  const t0 = c.currentTime;
  const total = ms / 1000;
  for (let t = 0; t < total; t += 0.025 + Math.random() * 0.045) {
    const fade = t < total * 0.7 ? 1 : 1 - (t - total * 0.7) / (total * 0.3);
    const swell = Math.min(1, t / 0.35);
    noise(c, t0 + t, 0.07 + Math.random() * 0.05, 'bandpass', 1400 + Math.random() * 2600, 0.9, 0.16 * fade * swell * intensity);
  }
}

/** 드럼롤: 점점 빨라지고 커지는 스네어, 끝에 심벌 */
export function drumroll(ms = 2400) {
  const c = ready();
  if (!c) return;
  const t0 = c.currentTime;
  const total = ms / 1000;
  let t = 0;
  while (t < total) {
    const p = t / total;
    noise(c, t0 + t, 0.06, 'highpass', 1800, 0.7, 0.1 + 0.28 * p);
    blip(t, 180 - 40 * p, 0.05, 0.05 + 0.1 * p, 'triangle');
    t += 0.085 - 0.058 * p;
  }
  noise(c, t0 + total, 1.4, 'highpass', 5000, 0.5, 0.22, 0.004); // 심벌
}

/** 팡파르: 솔-솔-솔-도(길게) + 화음 */
export function fanfare(big = false) {
  const c = ready();
  if (!c) return;
  const t0 = c.currentTime + 0.02;
  const G4 = 392, C5 = 523.25, E5 = 659.25, G5 = 783.99;
  brass(c, t0, G4, 0.16, 0.11);
  brass(c, t0 + 0.2, G4, 0.16, 0.11);
  brass(c, t0 + 0.4, G4, 0.16, 0.11);
  const hold = big ? 1.5 : 0.9;
  brass(c, t0 + 0.62, C5, hold, 0.13);
  brass(c, t0 + 0.62, E5, hold, 0.09);
  brass(c, t0 + 0.62, G5, hold, 0.08);
  if (big) {
    brass(c, t0 + 0.62, C5 / 2, hold, 0.12);
    noise(c, t0 + 0.62, 1.8, 'highpass', 4500, 0.5, 0.2, 0.004);
  }
}

/** 커튼이 열리는 소리: 올라가는 바람 소리 */
export function whoosh() {
  const c = ready();
  if (!c) return;
  const t0 = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(300, t0);
  f.frequency.exponentialRampToValueAtTime(2400, t0 + 1.4);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.2, t0 + 0.7);
  g.gain.linearRampToValueAtTime(0, t0 + 1.6);
  src.connect(f).connect(g).connect(master!);
  src.start(t0); src.stop(t0 + 1.7);
}

/** 스포트라이트가 후보를 지나갈 때의 똑딱 */
export function tick(pitch = 0) {
  if (!ready()) return;
  blip(0, 700 + pitch * 90, 0.07, 0.12, 'square');
}

/** 전환 화면의 차임 */
export function chime() {
  if (!ready()) return;
  blip(0, 880, 0.6, 0.12);
  blip(0.12, 1318.5, 0.8, 0.1);
}

/** 재생 중이거나 예약된 소리를 바로 줄인다 (탭으로 연출을 건너뛸 때) */
export function silence() {
  if (!on || !ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
}

/** 음량 0~1. 켜져 있으면 바로 반영하고, 바뀐 크기를 들려주는 짧은 확인음을 낸다. */
export function setVolume(v: number, preview = false) {
  level = Math.min(1, Math.max(0, v));
  if (ctx && master && on) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(gainFor(level), ctx.currentTime, 0.02);
    if (preview && level > 0) blip(0, 660, 0.09, 0.16);
  }
}
export const getVolume = () => level;

/** 스크린샷 셔터: 짧은 노이즈 두 번 + 낮은 틱 */
export function shutter() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  noise(c, t, 0.05, 'bandpass', 2600, 1.2, 0.3, 0.002);
  noise(c, t + 0.07, 0.09, 'bandpass', 1500, 1.0, 0.25, 0.002);
  blip(0.01, 180, 0.07, 0.12, 'triangle');
}
