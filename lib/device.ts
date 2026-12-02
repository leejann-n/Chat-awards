// 가상 기기(폰 프레임 + 무대)의 상태. 시상식 화면과 기기 껍데기가 서로 모르는 채로 이 저장소로만 이야기한다.
// 전원·음량 버튼, 다이내믹 아일랜드, 무대 조명, 배터리, 스크린샷이 모두 여기에 연결된다.
import { useSyncExternalStore } from 'react';
import * as sfx from './sfx';

export type ThemePart = 'open' | 'lock' | 'p1' | 'p2' | 'p3' | 'p4' | 'grand' | 'credits' | 'me';

export const VOLUME_STEPS = 5; // 0~5단계 = 0·20·40·60·80·100%
const DEFAULT_VOLUME = 3;
const ANNOUNCE_MS = 2900;

export interface DeviceState {
  theme: ThemePart; // 폰 안쪽 배경 · 무대 조명 색
  live: string; // 다이내믹 아일랜드 문구 ("3부 부문별 시상"), 비어 있으면 평소 모양
  progress: number; // 0~1 시상식 진행도 → 배터리
  announceId: number;
  announceText: string; // 비어 있지 않으면 아일랜드가 커진 상태
  flashId: number; // 관객석 카메라 플래시
  soundOn: boolean; // 효과음 켜짐(기본 꺼짐)
  volume: number; // 0~5
  volTick: number; // 음량이 바뀔 때마다 증가 → 볼륨 바 표시
  screen: 'on' | 'off';
  locked: boolean; // 잠금화면이 시상식 위를 덮고 있는지
  wakeId: number; // 전원으로 화면을 다시 켠 횟수
}

let state: DeviceState = {
  theme: 'open', live: '', progress: 0, announceId: 0, announceText: '', flashId: 0,
  soundOn: false, volume: DEFAULT_VOLUME, volTick: 0, screen: 'on', locked: false, wakeId: 0,
};
const listeners = new Set<() => void>();
const set = (patch: Partial<DeviceState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useDevice<T>(select: (s: DeviceState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state), () => select(state));
}
export const getDevice = () => state;

// 지금 보이는 카드를 저장하는 함수. 시상식 화면이 등록한다. (없으면 기기가 화면 전체를 직접 찍는다)
type ShotHandler = () => Promise<Blob | null>;
let shotHandler: ShotHandler | null = null;
export const setShotHandler = (h: ShotHandler | null) => { shotHandler = h; };
export const getShotHandler = () => shotHandler;

let announceTimer: ReturnType<typeof setTimeout> | null = null;

const applyAudio = (preview: boolean) => {
  sfx.setSfx(state.soundOn && state.volume > 0);
  sfx.setVolume(state.volume / VOLUME_STEPS, preview);
};

export const device = {
  setTheme: (theme: ThemePart) => state.theme !== theme && set({ theme }),
  setLive: (live: string) => state.live !== live && set({ live }),
  setProgress: (progress: number) => Math.abs(state.progress - progress) > 0.004 && set({ progress }),
  flash: () => set({ flashId: state.flashId + 1 }),

  /** 수상자 발표 순간: 아일랜드가 가로로 커지며 알림, 관객석에서 플래시 */
  announce: (text: string) => {
    if (announceTimer) clearTimeout(announceTimer);
    set({ announceId: state.announceId + 1, announceText: text, flashId: state.flashId + 1 });
    announceTimer = setTimeout(() => set({ announceText: '' }), ANNOUNCE_MS);
  },

  /* 소리: 🔈 토글과 음량 버튼이 같은 상태를 본다 */
  toggleSound: () => {
    if (state.soundOn) set({ soundOn: false });
    else set({ soundOn: true, volume: state.volume === 0 ? DEFAULT_VOLUME : state.volume });
    applyAudio(false);
  },
  volumeUp: () => {
    set({ volume: Math.min(VOLUME_STEPS, state.volume + 1), soundOn: true, volTick: state.volTick + 1 });
    applyAudio(true);
  },
  volumeDown: () => {
    const volume = Math.max(0, state.volume - 1);
    set({ volume, soundOn: volume === 0 ? false : state.soundOn, volTick: state.volTick + 1 });
    applyAudio(true);
  },
  /** 스크린샷 조합이 잡혔을 때 방금 누른 음량 변경을 되돌린다 */
  restoreVolume: (volume: number, soundOn: boolean) => {
    set({ volume, soundOn });
    applyAudio(false);
  },

  /** 전원 버튼 */
  power: () => {
    if (state.screen === 'on') {
      sfx.silence();
      set({ screen: 'off' });
    } else {
      set({ screen: 'on', locked: true, wakeId: state.wakeId + 1 }); // 다시 켜면 잠금화면부터
    }
  },
  setScreen: (screen: 'on' | 'off') => set({ screen }),
  lock: () => set({ locked: true }),
  unlock: () => set({ locked: false }),
};

export const effectiveSound = (s: DeviceState) => s.soundOn && s.volume > 0;
