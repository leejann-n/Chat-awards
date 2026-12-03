'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatStats } from '@/lib/model';
import { fmt, short, winnerLabel } from '@/lib/copy';
import { renderStoryPng, shareOrSave } from '@/lib/share';
import { siteUrl } from '@/lib/site';
import { track } from '@/lib/analytics';

// 마지막 카드: 감열지 영수증. "영수증 뽑기"를 누르면 프린터에서 출력되는 연출 뒤 PNG로 저장한다.
const MD = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

export default function Ending({ s, room, grand, inMe, onReplay, onPersonal, onRestart }: {
  s: ChatStats; room: string; grand?: string; inMe: boolean; onReplay: () => void; onPersonal: () => void; onRestart: () => void;
}) {
  const year = String(s.year);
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

  useEffect(() => { track('ceremony_completed'); }, []);

  // 링크 공유: 지원하는 기기는 공유 시트(Web Share), 아니면 주소를 복사한다. 대화 내용이나 방 이름은 싣지 않는다.
  const link = siteUrl();
  async function shareLink() {
    setNote('');
    const data = { title: '2026 단톡방 대상 시상식', text: '우리 단톡방도 올해의 수상자를 발표해 볼래요? 대화는 브라우저에서만 분석돼요.', url: link };
    try {
      if (navigator.share) {
        await navigator.share(data);
        setNote('링크를 공유했어요');
        track('share_link', { result: 'shared' });
      } else {
        await navigator.clipboard.writeText(link);
        setNote('링크를 복사했어요. 단톡방에 붙여 넣어 보세요');
        track('share_link', { result: 'copied' });
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') { track('share_link', { result: 'cancelled' }); return; }
      setNote(`링크를 직접 복사해 주세요: ${link}`);
    }
  }

  async function save() {
    try {
      const node = receipt.current!;
      // 영수증은 어두운 배경 위에 1080x1920(인스타 스토리 비율)로 담는다
      const blob = await renderStoryPng(node, { snapRoot: node.closest('.phone') as HTMLElement | null, background: '#14060b', footerSpace: 130 });
      const r = await shareOrSave(blob, `${year}-단톡방-시상식-영수증.png`, `${year} ${room} 시상식 영수증`);
      if (r !== 'cancelled') track('receipt_saved', { how: r });
      setNote(r === 'shared' ? '영수증을 공유했습니다.' : r === 'saved' ? '영수증을 이미지로 저장했습니다.' : '');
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
            <div className="r-title">{year} {room} 시상식 영수증</div>
            <div className="r-center">참가자 {s.participantCount}명 귀하</div>
            <div className="r-sep" />
            <div className="r-row"><span>총 메시지</span><i /><b>{fmt(s.totalMessages)}</b></div>
            <div className="r-row"><span>ㅋ 사용량</span><i /><b>{fmt(s.totalK)}</b></div>
            {s.busiestDay && <div className="r-row"><span>최다 발언일</span><i /><b>{MD(s.busiestDay.date)} {fmt(s.busiestDay.count)}개</b></div>}
            {s.topWords[0] && <div className="r-row"><span>올해의 단어</span><i /><b>{short(s.topWords[0].word, 8)}</b></div>}
            {grand && <div className="r-row"><span>대상</span><i /><b>{short(grand, 10)}</b></div>}
            {winners.map((a) => (
              <div className="r-row" key={a.id}><span>{a.title}</span><i /><b>{short(winnerLabel(a), 12)}</b></div>
            ))}
            <div className="r-sep" />
            <div className="r-total">합계: 우정 1년치 (환불 불가)</div>
            <div className="r-sep" />
            <div className="r-center">감사합니다 또 오세요 ♥</div>
            <div className="r-seal" aria-label={`${year}.12 ${room} 시상식 위원회 직인`}>
              <span>{year}.12</span>
              <b style={{ fontSize: `calc(var(--u) * ${[...room].length <= 4 ? 3.6 : [...room].length <= 7 ? 2.7 : 2.2}px)` }}>{short(room, 12)}</b>
              <span>시상식 위원회</span>
              <em>직인</em>
            </div>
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
        <button type="button" className="btn-ghost" onClick={onReplay}>{inMe ? '전체 시상식 보기' : '다시 보기'}</button>
        {!inMe && <button type="button" className="btn-ghost" onClick={onPersonal}>나만의 결산 보기</button>}
      </div>
      <div className="end-actions end-next" onClick={stop}>
        <button type="button" className="btn-next" onClick={onRestart}>다른 단톡방도 시상하기</button>
        {link && <button type="button" className="btn-next alt" onClick={shareLink}>링크 공유하기</button>}
      </div>
      <p className="end-note" role="status">{note}</p>
    </div>
  );
}
