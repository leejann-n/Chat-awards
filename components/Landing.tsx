'use client';

import { useRef, useState } from 'react';

interface Props {
  error: string;
  onFile: (file: File, useAi: boolean) => void;
  onSample: (useAi: boolean) => void;
  room: string;
  onRoom: (v: string) => void;
}

const AI_AVAILABLE = process.env.NEXT_PUBLIC_STANDALONE !== '1'; // 단독 실행 HTML에는 AI 심사 서버가 없다

export default function Landing({ error, onFile, onSample, room, onRoom }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [useAi, setUseAi] = useState(false); // 기본값은 꺼짐: 켜야만 대화 일부가 전송된다

  return (
    <div className="screen" style={{ justifyContent: 'flex-start' }}>
      <div className="carpet" aria-hidden />
      <section className="invite">
        <div className="year">2026</div>
        <h1 className="serif">단톡방 대상<br />시상식</h1>
        <p>
          당신의 단톡방이 시상식 후보에 올랐습니다.
          <br />
          대화 파일을 올리면 올해의 수상자를 발표합니다.
        </p>

        <label className="room-in">
          <span>단톡방 이름</span>
          <input type="text" value={room} maxLength={20} placeholder="예: 대학 동기" onChange={(e) => onRoom(e.target.value)} />
        </label>

        <button
          type="button"
          className={`drop${over ? ' over' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) onFile(f, useAi);
          }}
        >
          <b>카톡 대화 파일(.txt)을 여기에 놓으세요</b>
          또는 눌러서 파일 선택
        </button>
        <input
          ref={input}
          type="file"
          accept=".txt,text/plain"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f, useAi);
            e.target.value = '';
          }}
        />

        {AI_AVAILABLE && (
        <label className="ai-opt">
          <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
          <span>
            AI 심사 포함 <small>(대화 일부가 AI로 전송됩니다)</small>
          </span>
        </label>
        )}

        <button type="button" className="btn-ghost" onClick={() => onSample(useAi)}>
          샘플로 체험하기
        </button>
        {error && <p className="err" role="alert">{error}</p>}
      </section>
      <div className="privacy">{AI_AVAILABLE ? 'AI 심사를 켜지 않으면 대화는 이 기기 밖으로 나가지 않습니다.' : '대화는 이 기기 안에서만 분석되고 어디에도 저장되지 않습니다.'}</div>
    </div>
  );
}
