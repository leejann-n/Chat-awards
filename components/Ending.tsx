'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatStats } from '@/lib/stats';
import { fmt, short, winnerLabel } from '@/lib/copy';

const RECEIPT_FONT = 'Nanum Gothic Coding';

// 영수증 글자만 포함한 폰트(굵기 400/700)를 base64로 만들어 @font-face CSS로 돌려준다.
// 실패하면 빈 문자열: 폰트 없이(시스템 고정폭 폰트로) 저장한다.
async function receiptFontCss(text: string): Promise<string> {
  const chars = encodeURIComponent([...new Set(text + '0123456789.,:()♥')].join(''));
  const toDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result as string);
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  try {
    const faces = await Promise.all(
      [400, 700].map(async (w) => {
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${RECEIPT_FONT.replace(/ /g, '+')}:wght@${w}&text=${chars}`)).text();
        const src = /url\((https:[^)]+)\)/.exec(css)?.[1];
        if (!src) return '';
        const data = await toDataUrl(await (await fetch(src)).blob());
        return `@font-face{font-family:'${RECEIPT_FONT}';font-weight:${w};src:url(${data});}`;
      }),
    );
    return faces.join('');
  } catch {
    return '';
  }
}

// 마지막 카드: 감열지 영수증. "영수증 뽑기"를 누르면 프린터에서 출력되는 연출 뒤 PNG로 저장한다.
export default function Ending({ s, onReplay, onRestart }: { s: ChatStats; onReplay: () => void; onRestart: () => void }) {
  const year = s.monthly[0]?.month.slice(0, 4) ?? '2026';
  const root = useRef<HTMLDivElement>(null);
  const receipt = useRef<HTMLDivElement>(null);
  // 이미지로 뽑을 때는 cqw를 쓸 수 없어서, 프레임 폭의 1%를 px로 환산한 값(u)으로 영수증을 그린다.
  const [u, setU] = useState(4);
  const [phase, setPhase] = useState<'idle' | 'printing' | 'done'>('idle');
  const [runId, setRunId] = useState(0);
  const [note, setNote] = useState('');

  useEffect(() => {
    const phone = root.current?.closest('.phone') as HTMLElement | null;
    if (!phone) return;
    const measure = () => setU(phone.clientWidth / 100);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(phone);
    return () => ro.disconnect();
  }, []);

  const stop = (e: React.MouseEvent) => e.stopPropagation(); // 버튼 클릭이 카드 이동으로 번지지 않게

  async function save() {
    try {
      const node = receipt.current!;
      const { toPng } = await import('html-to-image');
      // 구글 폰트 CSS는 교차 출처라 html-to-image가 읽지 못한다. 영수증에 쓰인 글자만 담은 폰트를 직접 받아 넣는다.
      const fontEmbedCSS = await receiptFontCss(node.textContent ?? '');
      const opts = { pixelRatio: 2, fontEmbedCSS };
      // 사파리는 첫 호출이 빈 이미지로 나오는 경우가 있어 한 번 미리 그려 둔다 (html-to-image 알려진 문제)
      if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await toPng(node, opts).catch(() => '');
      const url = await toPng(node, opts);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${year}-단톡방-시상식-영수증.png`;
      a.click();
      setNote('영수증을 이미지로 저장했습니다.');
    } catch {
      setNote('이미지 저장에 실패했습니다. 한 장 더 뽑아 다시 시도해 주세요.');
    }
    setPhase('done');
  }

  const winners = s.awards.filter((a) => a.winner);
  return (
    <div className="screen card ending" ref={root} style={{ gap: 0, ['--u' as string]: u }}>
      <div className="printer" aria-hidden>
        <i className="led" />
        <div className="slot" />
      </div>

      <div className="out">
        {phase === 'idle' && <p className="out-hint">영수증을 뽑아 보세요</p>}
        <div key={runId} className={`slide ${phase}`} onAnimationEnd={() => phase === 'printing' && save()}>
          <div className="receipt" ref={receipt}>
            <div className="r-title">{year} 단톡방 시상식 영수증</div>
            <div className="r-center">참가자 {s.participantCount}명 귀하</div>
            <div className="r-sep" />
            <div className="r-row"><span>총 메시지</span><i /><b>{fmt(s.totalMessages)}</b></div>
            <div className="r-row"><span>ㅋ 사용량</span><i /><b>{fmt(s.totalK)}</b></div>
            {winners.map((a) => (
              <div className="r-row" key={a.id}><span>{a.title}</span><i /><b>{short(winnerLabel(a), 12)}</b></div>
            ))}
            <div className="r-sep" />
            <div className="r-total">합계: 우정 1년치 (환불 불가)</div>
            <div className="r-sep" />
            <div className="r-center">감사합니다 또 오세요 ♥</div>
          </div>
        </div>
      </div>

      <div className="end-actions" onClick={stop}>
        <button
          type="button"
          className="btn-gold"
          disabled={phase === 'printing'}
          onClick={() => { setNote(''); setRunId((n) => n + 1); setPhase('printing'); }}
        >
          {phase === 'printing' ? '출력 중…' : phase === 'done' ? '한 장 더 뽑기' : '영수증 뽑기'}
        </button>
        <button type="button" className="btn-ghost" onClick={onReplay}>다시 보기</button>
      </div>
      <p className="end-note" role="status">{note}</p>
      <button type="button" className="end-link" onClick={(e) => { stop(e); onRestart(); }}>다른 파일 올리기</button>
    </div>
  );
}
