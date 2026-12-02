'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatStats } from '@/lib/model';
import { createAnalyzer, type Analyzer } from '@/lib/analyzer';
import { fetchAiResult, type AiResult } from '@/lib/ai';
import Landing from '@/components/Landing';
import Loading from '@/components/Loading';
import Ceremony from '@/components/Ceremony';

type Stage = 'landing' | 'loading' | 'show';
// 단독 실행 HTML(scripts/build-standalone.mjs)에서는 서버가 없어 샘플을 내장하고 AI 심사를 끈다.
const STANDALONE = process.env.NEXT_PUBLIC_STANDALONE === '1';
const MIN_LOADING_MS = 1600; // 분석이 아무리 빨라도 연출상 이만큼은 로딩 화면을 보여준다
const loadSample = async () =>
  (window as unknown as { __SAMPLE__?: string }).__SAMPLE__ ?? (await fetch('/sample.txt')).text();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Home() {
  const [stage, setStage] = useState<Stage>('landing');
  const [stats, setStats] = useState<ChatStats | null>(null);
  const [ai, setAi] = useState<AiResult | null>(null);
  const [error, setError] = useState('');
  const [room, setRoom] = useState('');
  const [progress, setProgress] = useState({ value: 0, label: '파일을 여는 중' });
  const analyzer = useRef<Analyzer | null>(null);

  useEffect(() => () => analyzer.current?.dispose(), []);

  // 분석(파싱 + 통계)은 Web Worker 안에서만 한다. 서버로 나가는 것은 사용자가 AI 심사를 켠 경우의 추린 표본뿐이다.
  async function run(getText: () => Promise<string>, wantsAi: boolean) {
    const useAi = wantsAi && !STANDALONE;
    setError('');
    setProgress({ value: 0, label: '파일을 여는 중' });
    setStage('loading');
    const started = Date.now();
    try {
      analyzer.current?.dispose();
      const a = (analyzer.current = createAnalyzer());
      const text = await getText();
      const result = await a.analyze(text, (value, label) => setProgress({ value, label }));
      if (!result) {
        throw new Error('대화를 찾지 못했습니다. 카카오톡의 대화 내보내기로 저장한 .txt 파일인지 확인해 주세요.');
      }
      // AI 심사는 켠 경우에만, 대화 원문이 아니라 추린 표본만 보낸다. 실패하면 null → AI 카드만 빠진다.
      let aiResult: AiResult | null = null;
      if (useAi) {
        setProgress({ value: 1, label: 'AI 심사위원이 심사하는 중' });
        const req = await a.aiRequest();
        aiResult = req ? await fetchAiResult(req) : null;
      } else {
        setProgress({ value: 1, label: '시상식을 준비하는 중' });
      }
      await sleep(Math.max(0, MIN_LOADING_MS - (Date.now() - started)));
      setAi(aiResult);
      setStats(result);
      setStage('show');
    } catch (e) {
      setStage('landing');
      setError(e instanceof Error ? e.message : '파일을 읽지 못했습니다. 다시 시도해 주세요.');
    }
  }

  // 여러 해가 들어 있는 파일에서 다른 해를 고른다. 표본 데이터가 해마다 달라 AI 결과는 비운다.
  async function pickYear(year: number) {
    if (!analyzer.current || !stats || year === stats.year) return;
    try {
      const next = await analyzer.current.setYear(year, () => {});
      setAi(null);
      setStats(next);
    } catch {
      /* 실패하면 지금 화면을 그대로 둔다 */
    }
  }

  return (
    <main className="hall">
      <div className="phone">
        {stage === 'landing' && (
          <Landing
            error={error}
            room={room}
            onRoom={setRoom}
            onFile={(f, useAi) => run(() => f.text(), useAi)}
            onSample={(useAi) => run(loadSample, useAi)}
          />
        )}
        {stage === 'loading' && <Loading value={progress.value} label={progress.label} />}
        {stage === 'show' && stats && (
          <Ceremony stats={stats} ai={ai} room={room} onRestart={() => setStage('landing')} onYear={pickYear} />
        )}
      </div>
    </main>
  );
}
