'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatStats } from '@/lib/model';
import { createAnalyzer, type Analyzer } from '@/lib/analyzer';
import { AI_KINDS, aiOff, aiStart, resolveSpeeches, runAi, type AiPick, type AiBundle, type AiKind, type AiState, type AiStatus } from '@/lib/ai';
import Landing from '@/components/Landing';
import Loading from '@/components/Loading';
import Ceremony from '@/components/Ceremony';
import Device from '@/components/Device';
import Lock from '@/components/Lock';
import ErrorReport from '@/components/ErrorReport';
import { device, useDevice } from '@/lib/device';
import { analyzeFormat, type ReportData } from '@/lib/report';
import { msBucket, sizeBucket, track } from '@/lib/analytics';

type Stage = 'landing' | 'loading' | 'lock' | 'show' | 'report';
// 단독 실행 HTML(scripts/build-standalone.mjs)에서는 서버가 없어 샘플을 내장하고 AI 심사를 끈다.
const STANDALONE = process.env.NEXT_PUBLIC_STANDALONE === '1';
const MIN_LOADING_MS = 1600; // 분석이 아무리 빨라도 연출상 이만큼은 로딩 화면을 보여준다
const loadSample = async () =>
  (window as unknown as { __SAMPLE__?: string }).__SAMPLE__ ?? (await fetch('/sample.txt')).text();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Home() {
  const [stage, setStage] = useState<Stage>('landing');
  const [stats, setStats] = useState<ChatStats | null>(null);
  const [ai, setAi] = useState<AiState>(aiOff());
  const locked = useDevice((s) => s.locked);
  const stopAi = useRef<(() => void) | null>(null);
  const wantsAiRef = useRef(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<ReportData | null>(null); // 파싱 실패 시 줄 형식만 담은 리포트 (대화 원문은 담지 않는다)
  const [room, setRoom] = useState('');
  const [progress, setProgress] = useState({ value: 0, label: '파일을 여는 중' });
  const analyzer = useRef<Analyzer | null>(null);

  // 시상식 밖(업로드·로딩) 화면에서는 폰 안팎의 분위기를 오프닝 테마로
  useEffect(() => {
    if (stage === 'landing' || stage === 'loading' || stage === 'report') { device.setTheme('open'); device.setLive(''); device.setProgress(0); }
  }, [stage]);

  useEffect(() => () => { stopAi.current?.(); analyzer.current?.dispose(); }, []);

  // AI는 시상식을 막지 않는다: 분석이 끝나면 바로 시작하고, 결과는 오는 대로 반영한다.
  async function startAi(a: Analyzer) {
    stopAi.current?.();
    stopAi.current = null;
    const bundle: AiBundle | null = await a.aiRequest();
    if (!bundle) { setAi(aiOff()); return; }
    const kinds = AI_KINDS.filter((k) => bundle.reqs[k]);
    setAi(aiStart(kinds));
    stopAi.current = runAi(bundle, (kind: AiKind, status: AiStatus, data?: unknown) =>
      setAi((s) => ({
        ...s,
        status: { ...s.status, [kind]: status },
        data: status !== 'done' ? s.data : { ...s.data, [kind]: kind === 'speeches' ? resolveSpeeches(data as AiPick[], bundle.reqs.speeches) : data },
      })),
    );
  }

  // 분석(파싱 + 통계)은 Web Worker 안에서만 한다. 서버로 나가는 것은 사용자가 AI 심사를 켠 경우의 추린 표본뿐이다.
  async function run(getText: () => Promise<string>, wantsAi: boolean, file?: { name: string; size: number }) {
    const useAi = wantsAi && !STANDALONE;
    setError('');
    setReport(null);
    track('upload_started', { source: file ? 'file' : 'sample', ai: useAi });
    setProgress({ value: 0, label: '파일을 여는 중' });
    setStage('loading');
    const started = Date.now();
    try {
      analyzer.current?.dispose();
      const a = (analyzer.current = createAnalyzer());
      const text = await getText();
      const result = await a.analyze(text, (value, label) => setProgress({ value, label }));
      if (!result) {
        // 대화를 못 찾았다: 내용 없이 줄 형식만 뽑은 오류 리포트 화면으로 (원문은 여기서 버린다)
        setReport(analyzeFormat(text, file?.name ?? '', file?.size));
        track('analysis_failed', { reason: 'parse' });
        setStage('report');
        return;
      }
      track('analysis_done', { size: sizeBucket(result.totalMessages), ms: msBucket(Date.now() - started) });
      setProgress({ value: 1, label: '시상식을 준비하는 중' });
      await sleep(Math.max(0, MIN_LOADING_MS - (Date.now() - started)));
      wantsAiRef.current = useAi;
      setAi(aiOff());
      setStats(result);
      device.lock();
      setStage('lock'); // 잠금화면에서 시작 → 밀어서 입장하면 시상식(커튼 오프닝)
      // AI 심사는 켠 경우에만, 대화 원문이 아니라 용도별로 추린 일부만 보낸다.
      if (useAi) void startAi(a);
    } catch (e) {
      track('analysis_failed', { reason: 'read' });
      setStage('landing');
      setError(e instanceof Error ? e.message : '파일을 읽지 못했습니다. 다시 시도해 주세요.');
    }
  }

  // 여러 해가 들어 있는 파일에서 다른 해를 고른다. 표본 데이터가 해마다 달라 AI 결과는 비운다.
  async function pickYear(year: number) {
    if (!analyzer.current || !stats || year === stats.year) return;
    try {
      const next = await analyzer.current.setYear(year, () => {});
      setStats(next);
      setAi(aiOff());
      stopAi.current?.();
      if (wantsAiRef.current) void startAi(analyzer.current);
    } catch {
      /* 실패하면 지금 화면을 그대로 둔다 */
    }
  }

  const showLock = locked && !!stats && (stage === 'lock' || stage === 'show');
  return (
    <Device
      overlay={showLock ? (
        <Lock
          stats={stats!}
          room={room}
          onUnlock={() => { track('ceremony_entered'); setStage('show'); }}
          onGone={() => device.unlock()}
        />
      ) : null}
    >
      {stage === 'landing' && (
        <Landing
          error={error}
          room={room}
          onRoom={setRoom}
          onFile={(f, useAi) => run(() => f.text(), useAi, { name: f.name, size: f.size })}
          onSample={(useAi) => run(loadSample, useAi)}
        />
      )}
      {stage === 'report' && report && <ErrorReport data={report} onBack={() => { setReport(null); setStage('landing'); }} />}
      {stage === 'loading' && <Loading value={progress.value} label={progress.label} />}
      {stage === 'show' && stats && (
        <Ceremony stats={stats} ai={ai} room={room} onRestart={() => { track('restart'); stopAi.current?.(); setAi(aiOff()); setStage('landing'); }} onYear={pickYear} />
      )}
    </Device>
  );
}
