'use client';

import { useState } from 'react';
import { parseKakao } from '@/lib/parser';
import { computeStats, type ChatStats } from '@/lib/stats';
import { buildAiRequest, fetchAiResult, type AiResult } from '@/lib/ai';
import Landing from '@/components/Landing';
import Loading from '@/components/Loading';
import Ceremony from '@/components/Ceremony';

type Stage = 'landing' | 'loading' | 'show';
// 단독 실행 HTML(scripts/build-standalone.mjs)에서는 서버가 없어 샘플을 내장하고 AI 심사를 끈다.
const STANDALONE = process.env.NEXT_PUBLIC_STANDALONE === '1';
const loadSample = async () =>
  (window as unknown as { __SAMPLE__?: string }).__SAMPLE__ ?? (await fetch('/sample.txt')).text();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Home() {
  const [stage, setStage] = useState<Stage>('landing');
  const [stats, setStats] = useState<ChatStats | null>(null);
  const [ai, setAi] = useState<AiResult | null>(null);
  const [error, setError] = useState('');

  // 분석 자체는 즉시 끝나지만, 연출을 위해 최소 2.8초 로딩 화면을 보여준다.
  // 분석은 브라우저 안에서만 한다. 서버로 나가는 것은 사용자가 AI 심사를 켠 경우의 추린 표본뿐이다.
  async function run(getText: () => Promise<string>, wantsAi: boolean) {
    const useAi = wantsAi && !STANDALONE;
    setError('');
    setStage('loading');
    const started = Date.now();
    try {
      const messages = parseKakao(await getText());
      if (!messages.some((m) => m.type !== 'system')) {
        throw new Error('대화를 찾지 못했습니다. 카카오톡의 대화 내보내기로 저장한 .txt 파일인지 확인해 주세요.');
      }
      const result = computeStats(messages);
      // AI 심사는 켠 경우에만, 대화 원문이 아니라 추린 표본만 보낸다. 실패하면 null → AI 카드만 빠진다.
      const aiPromise = useAi ? fetchAiResult(buildAiRequest(messages, result)) : Promise.resolve(null);
      const aiResult = await aiPromise;
      await sleep(Math.max(0, 2800 - (Date.now() - started)));
      setAi(aiResult);
      setStats(result);
      setStage('show');
    } catch (e) {
      setStage('landing');
      setError(e instanceof Error ? e.message : '파일을 읽지 못했습니다. 다시 시도해 주세요.');
    }
  }

  return (
    <main className="hall">
      <div className="phone">
        {stage === 'landing' && (
          <Landing
            error={error}
            onFile={(f, useAi) => run(() => f.text(), useAi)}
            onSample={(useAi) => run(loadSample, useAi)}
          />
        )}
        {stage === 'loading' && <Loading />}
        {stage === 'show' && stats && <Ceremony stats={stats} ai={ai} onRestart={() => setStage('landing')} />}
      </div>
    </main>
  );
}
