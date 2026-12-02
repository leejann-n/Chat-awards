// 분석 엔진: 파싱 → 통계. Web Worker 안에서도, (워커를 못 쓰는 환경에서) 메인 스레드에서도 같은 코드가 돈다.
import { buildAiRequest, type AiRequest } from './ai';
import { parseKakao, type ChatMessage } from './parser';
import { computeStats, defaultYear, yearCounts } from './stats';
import type { ChatStats } from './model';

export type Progress = (fraction: number, label: string) => void;

export interface Engine {
  /** 텍스트를 읽어 파싱만 한다. 대화가 없으면 stats()를 부르기 전에 count가 0이다. */
  load(text: string, onProgress: Progress): { count: number };
  stats(year: number | undefined, onProgress: Progress): ChatStats;
  aiRequest(stats: ChatStats): AiRequest;
}

const PARSE_SHARE = 0.4; // 진행률에서 파싱이 차지하는 비중

export function createEngine(): Engine {
  let messages: ChatMessage[] = [];
  return {
    load(text, onProgress) {
      messages = parseKakao(text, (f) => onProgress(f * PARSE_SHARE, '대화를 읽는 중'));
      return { count: messages.filter((m) => m.type !== 'system').length };
    },
    stats(year, onProgress) {
      const y = year ?? defaultYear(yearCounts(messages));
      return computeStats(messages, {
        year: y,
        onProgress: (f) => onProgress(PARSE_SHARE + f * (1 - PARSE_SHARE), f < 0.72 ? '메시지를 세는 중' : f < 0.9 ? '상을 심사하는 중' : '관계와 이야기를 엮는 중'),
      });
    },
    aiRequest(stats) {
      return buildAiRequest(messages.filter((m) => m.timestamp.getFullYear() === stats.year), stats);
    },
  };
}
