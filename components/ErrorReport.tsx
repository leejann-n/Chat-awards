'use client';

import { useMemo, useState } from 'react';
import { browserLabel, DEVICE_LABEL, formatReport, platformGuess, type DeviceKind, type ReportData } from '@/lib/report';
import { track } from '@/lib/analytics';
import ExportGuide from './ExportGuide';

const ISSUES_URL = 'https://github.com/leejann-n/Chat-awards/issues/new';
const DEVICES: DeviceKind[] = ['android', 'iphone', 'pc', 'other'];

// 파싱 실패 화면. 대화 내용과 이름은 쓰지 않고, 줄 "형식"만 보여 주어 복사해서 보낼 수 있게 한다.
export default function ErrorReport({ data, onBack }: { data: ReportData; onBack: () => void }) {
  const [device, setDevice] = useState<DeviceKind>(() => (typeof navigator === 'undefined' ? 'other' : platformGuess(navigator.userAgent)));
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('');
  const [guide, setGuide] = useState(false);

  const text = useMemo(
    () => formatReport(data, device, { browser: typeof navigator === 'undefined' ? '' : browserLabel(navigator.userAgent) }),
    [data, device],
  );

  const reason = data.looksZip
    ? 'ZIP 파일로 보여요. 내보내기에서 「텍스트 메시지만 보내기」를 골라 .txt로 저장해 주세요.'
    : data.brokenChars > 20
      ? '글자가 깨져 있어요. 카카오톡에서 내보낸 원본 .txt를 그대로 올려 주세요.'
      : '이 파일에서 카카오톡 대화 형식을 찾지 못했어요. 아래 내용을 복사해 보내 주시면 형식을 확인해 지원할게요.';

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      // 클립보드 권한이 없으면 글을 선택해 둔다 (직접 복사)
      const pre = document.getElementById('rp-pre');
      if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s?.removeAllRanges(); s?.addRange(r); }
      setCopied('fail');
    }
    track('report_copied', { device });
  }

  return (
    <div className="screen report" style={{ justifyContent: 'flex-start' }}>
      <div className="rp-card">
        <h1 className="serif">파일을 읽지 못했어요</h1>
        <p className="rp-reason">{reason}</p>

        <p className="rp-q">쓰고 계신 기기는?</p>
        <div className="rp-devices" role="radiogroup" aria-label="기기 종류">
          {DEVICES.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={device === d} className={device === d ? 'on' : ''} onClick={() => { setDevice(d); setCopied(''); }}>{DEVICE_LABEL[d]}</button>
          ))}
        </div>

        <p className="rp-safe">🔒 대화 내용과 이름은 들어 있지 않아요. 줄 모양만 담았어요.</p>
        <pre id="rp-pre" className="rp-pre" tabIndex={0}>{text}</pre>

        <div className="rp-actions">
          <button type="button" className="btn-gold" onClick={copy}>{copied === 'ok' ? '복사했어요 ✓' : '리포트 복사하기'}</button>
          <a className="btn-ghost" href={ISSUES_URL} target="_blank" rel="noopener noreferrer">GitHub로 보내기</a>
        </div>
        <p className="rp-status" role="status">{copied === 'fail' ? '자동 복사가 막혀 있어요. 선택된 글을 길게 눌러 복사해 주세요.' : ''}</p>

        <div className="rp-links">
          <button type="button" onClick={() => setGuide(true)}>내보내기 방법 보기</button>
          <button type="button" onClick={onBack}>다른 파일 올리기</button>
        </div>
      </div>
      {guide && <ExportGuide onClose={() => setGuide(false)} />}
    </div>
  );
}
