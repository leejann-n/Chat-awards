'use client';

import { useState } from 'react';
import { platformGuess } from '@/lib/report';

type Tab = 'android' | 'iphone' | 'pc';

const TABS: { id: Tab; label: string }[] = [
  { id: 'android', label: '안드로이드' },
  { id: 'iphone', label: '아이폰' },
  { id: 'pc', label: 'PC' },
];

const STEPS: Record<Tab, { text: string; note?: string }[]> = {
  android: [
    { text: '내보낼 단톡방을 엽니다.' },
    { text: '오른쪽 위 ≡ (메뉴)를 누릅니다.' },
    { text: '메뉴 오른쪽 아래의 ⚙ (설정)를 누릅니다.' },
    { text: '「대화 내용 내보내기」 → 「텍스트 메시지만 보내기」를 고릅니다.', note: '사진 포함은 고르지 마세요. ZIP 파일이라 열리지 않아요.' },
    { text: '공유 목록에서 「내 파일」이나 Google 드라이브처럼 기억할 수 있는 곳에 저장합니다.' },
    { text: '이 화면으로 돌아와 파일 상자를 누르고, 저장한 .txt 파일을 고릅니다.' },
  ],
  iphone: [
    { text: '내보낼 단톡방을 엽니다.' },
    { text: '오른쪽 위 ≡ (메뉴)를 누릅니다.' },
    { text: '메뉴 오른쪽 아래의 ⚙ (설정)를 누릅니다.' },
    { text: '「대화 내용 내보내기」 → 「텍스트 메시지만 보내기」를 고릅니다.', note: '사진 포함은 고르지 마세요. ZIP 파일이라 열리지 않아요.' },
    { text: '공유창에서 「파일에 저장」을 눌러 「내 iPhone」(또는 iCloud Drive)에 저장합니다.' },
    { text: '이 화면으로 돌아와 파일 상자를 누르고, 「둘러보기」에서 저장한 .txt 파일을 고릅니다.' },
  ],
  pc: [
    { text: '카카오톡 PC에서 내보낼 단톡방을 엽니다.' },
    { text: '오른쪽 위 ≡ (메뉴)를 누릅니다.' },
    { text: '「대화 내용 내보내기」를 고릅니다.' },
    { text: '「텍스트 파일(.txt)」로 저장 위치를 정해 저장합니다.' },
    { text: '이 화면의 파일 상자에 .txt를 끌어다 놓거나, 눌러서 고릅니다.', note: '폰에서 보고 싶다면 파일을 「나와의 채팅」으로 보낸 뒤 폰에서 저장하세요.' },
  ],
};

// 단톡방 내보내기 안내. 폰 화면 아래에서 올라오는 시트이고, 안쪽만 스크롤된다.
export default function ExportGuide({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(() => {
    const g = typeof navigator === 'undefined' ? 'other' : platformGuess(navigator.userAgent);
    return g === 'iphone' || g === 'pc' ? g : 'android';
  });

  return (
    <div className="guide" role="dialog" aria-modal="true" aria-label="카톡 대화 내보내기 방법" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
      <div className="guide-sheet">
        <div className="guide-grip" aria-hidden />
        <header className="guide-head">
          <h2 className="serif">카톡 대화 내보내기</h2>
          <button type="button" className="guide-x" onClick={onClose} aria-label="닫기">✕</button>
        </header>

        <div className="guide-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>

        <div className="guide-body" role="tabpanel">
          <ol className="guide-steps">
            {STEPS[tab].map((s, i) => (
              <li key={`${tab}-${i}`}>
                <span className="guide-no" aria-hidden>{i + 1}</span>
                <div>
                  <p>{s.text}</p>
                  {s.note && <small>{s.note}</small>}
                </div>
              </li>
            ))}
          </ol>
          <p className="guide-tip">
            한국어로 설정된 카카오톡에서 내보낸 파일만 읽을 수 있어요. 메뉴 이름과 위치는 앱 버전에 따라 조금 다를 수 있어요.
          </p>
        </div>

        <button type="button" className="btn-gold guide-ok" onClick={onClose}>확인했어요</button>
      </div>
    </div>
  );
}
