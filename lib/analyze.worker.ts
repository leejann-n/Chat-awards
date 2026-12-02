// Web Worker: 파싱과 분석을 화면 스레드 밖에서 돌린다. 대화 원문은 이 워커 안에만 있다.
import { createEngine } from './engine';

export type WorkerRequest =
  | { id: number; type: 'analyze'; text: string; year?: number }
  | { id: number; type: 'year'; year: number }
  | { id: number; type: 'aiRequest' };

const engine = createEngine();
let lastStats: ReturnType<typeof engine.stats> | null = null;
const ctx = self as unknown as { postMessage: (m: unknown) => void; onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null };

let lastSent = 0;
const progressFor = (id: number) => (value: number, label: string) => {
  const now = Date.now();
  if (value < 1 && now - lastSent < 60) return; // 너무 자주 보내지 않는다
  lastSent = now;
  ctx.postMessage({ id, type: 'progress', value, label });
};

ctx.onmessage = (e) => {
  const req = e.data;
  try {
    if (req.type === 'analyze') {
      const { count } = engine.load(req.text, progressFor(req.id));
      if (!count) { ctx.postMessage({ id: req.id, type: 'empty' }); return; }
      lastStats = engine.stats(req.year, progressFor(req.id));
      ctx.postMessage({ id: req.id, type: 'result', stats: lastStats });
    } else if (req.type === 'year') {
      lastStats = engine.stats(req.year, progressFor(req.id));
      ctx.postMessage({ id: req.id, type: 'result', stats: lastStats });
    } else if (req.type === 'aiRequest') {
      ctx.postMessage({ id: req.id, type: 'aiRequest', request: lastStats ? engine.aiRequest(lastStats) : null });
    }
  } catch (err) {
    ctx.postMessage({ id: req.id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
