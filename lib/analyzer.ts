// 화면 쪽 분석기: 가능하면 Web Worker로, 안 되면 같은 엔진을 메인 스레드에서 돌린다.
import type { AiRequest } from './ai';
import { createEngine, type Engine, type Progress } from './engine';
import type { ChatStats } from './model';

export interface Analyzer {
  analyze(text: string, onProgress: Progress): Promise<ChatStats | null>; // 대화가 없으면 null
  setYear(year: number, onProgress: Progress): Promise<ChatStats>;
  aiRequest(): Promise<AiRequest | null>;
  dispose(): void;
}

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void; onProgress?: Progress }; // eslint-disable-line @typescript-eslint/no-explicit-any

function makeWorker(): Worker | null {
  try {
    // 단독 실행 HTML(scripts/build-standalone.mjs)은 워커 코드를 문자열로 내장한다.
    const src = (window as unknown as { __WORKER_SRC__?: string }).__WORKER_SRC__;
    if (src) return new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    return new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return null;
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0));

function mainThreadAnalyzer(): Analyzer {
  const engine: Engine = createEngine();
  let last: ChatStats | null = null;
  return {
    async analyze(text, onProgress) {
      await tick();
      const { count } = engine.load(text, onProgress);
      if (!count) return null;
      await tick();
      return (last = engine.stats(undefined, onProgress));
    },
    async setYear(year, onProgress) {
      await tick();
      return (last = engine.stats(year, onProgress));
    },
    async aiRequest() {
      return last ? engine.aiRequest(last) : null;
    },
    dispose() {},
  };
}

export function createAnalyzer(): Analyzer {
  const worker = makeWorker();
  if (!worker) return mainThreadAnalyzer();

  let seq = 0;
  const pending = new Map<number, Pending>();
  let fallback: Analyzer | null = null;
  const failAll = (e: Error) => { for (const p of pending.values()) p.reject(e); pending.clear(); };

  worker.onmessage = (e: MessageEvent) => {
    const m = e.data;
    const p = pending.get(m.id);
    if (!p) return;
    if (m.type === 'progress') { p.onProgress?.(m.value, m.label); return; }
    pending.delete(m.id);
    if (m.type === 'result') p.resolve(m.stats);
    else if (m.type === 'empty') p.resolve(null);
    else if (m.type === 'aiRequest') p.resolve(m.request);
    else p.reject(new Error(m.message || '분석에 실패했습니다.'));
  };
  worker.onerror = () => failAll(new Error('worker-failed'));

  const call = <T,>(msg: object, onProgress?: Progress): Promise<T> =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject, onProgress });
      worker.postMessage({ ...msg, id });
    });

  return {
    async analyze(text, onProgress) {
      try {
        return await call<ChatStats | null>({ type: 'analyze', text }, onProgress);
      } catch (e) {
        if (!(e instanceof Error) || e.message !== 'worker-failed') throw e;
        // 워커가 뜨지 못한 환경(file:// 등): 메인 스레드로 다시 시도
        fallback = mainThreadAnalyzer();
        return fallback.analyze(text, onProgress);
      }
    },
    setYear: (year, onProgress) => (fallback ? fallback.setYear(year, onProgress) : call<ChatStats>({ type: 'year', year }, onProgress)),
    aiRequest: () => (fallback ? fallback.aiRequest() : call<AiRequest | null>({ type: 'aiRequest' })),
    dispose() { worker.terminate(); },
  };
}
