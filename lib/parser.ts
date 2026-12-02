// 카카오톡 대화 내보내기(.txt) 파서 — PC / 안드로이드 / 아이폰 형식 지원

export type MessageType =
  | 'text'
  | 'photo'
  | 'emoticon'
  | 'video'
  | 'deleted'
  | 'system';

export interface ChatMessage {
  sender: string; // system 메시지는 ''
  timestamp: Date;
  text: string;
  type: MessageType;
}

const DATE = String.raw`(\d{4})(?:년|\.) ?(\d{1,2})(?:월|\.) ?(\d{1,2})(?:일|\.)`;

// "--------------- 2026년 3월 5일 목요일 ---------------" / "2026년 3월 5일 목요일"
const RE_SEP = new RegExp(
  String.raw`^(?:-+\s*)?${DATE}(?: ?[월화수목금토일]요일)?\s*(?:-+)?$`,
);
// "[이름] [오후 3:24] 메시지"
const RE_PC = /^\[(.+?)\] \[(오전|오후) (\d{1,2}):(\d{2})\] ?(.*)$/;
// 안드로이드 "2026년 3월 5일 오후 3:24, 이름 : 메시지" / 아이폰 "2026. 3. 5. 오후 3:24, 이름 : 메시지"
const RE_FULL = new RegExp(
  String.raw`^${DATE} (오전|오후) (\d{1,2}):(\d{2})(?:,\s|:\s|\s)(.*)$`,
);
// 헤더 없는 시스템 줄 (PC 입장/퇴장 등)
const RE_SYSTEM_LINE =
  /(들어왔습니다|나갔습니다|초대했습니다|내보냈습니다|내보내졌습니다)\.?$/;

function to24h(ampm: string, h: number): number {
  if (ampm === '오전') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

export function classify(text: string): MessageType {
  const t = text.trim();
  if (t === '사진' || /^사진 \d+장$/.test(t)) return 'photo';
  if (t === '이모티콘' || t === '(이모티콘)') return 'emoticon';
  if (t === '동영상') return 'video';
  if (t === '삭제된 메시지입니다.' || t === '삭제된 메시지입니다') return 'deleted';
  return 'text';
}

export function parseKakao(raw: string): ChatMessage[] {
  const lines = raw.replace(/^﻿/, '').split(/\r?\n/);
  const out: ChatMessage[] = [];

  let curDate: { y: number; m: number; d: number } | null = null;
  // 이어붙일 대상 / 마지막 시각 (클로저에서 갱신하므로 객체로 보관)
  const state: { last: ChatMessage | null; lastTs: Date | null } = {
    last: null,
    lastTs: null,
  };

  const push = (msg: ChatMessage) => {
    out.push(msg);
    state.last = msg;
    state.lastTs = msg.timestamp;
  };

  for (const line of lines) {
    // 1) 날짜 구분선
    const sep = RE_SEP.exec(line.trim());
    if (sep && (line.includes('요일') || line.trim().startsWith('-'))) {
      curDate = { y: +sep[1], m: +sep[2], d: +sep[3] };
      state.last = null;
      continue;
    }

    // 2) PC: [이름] [오후 3:24] 메시지
    const pc = RE_PC.exec(line);
    if (pc && curDate) {
      const ts = new Date(
        curDate.y, curDate.m - 1, curDate.d,
        to24h(pc[2], +pc[3]), +pc[4],
      );
      push({ sender: pc[1], timestamp: ts, text: pc[5], type: classify(pc[5]) });
      continue;
    }

    // 3) 안드로이드 / 아이폰
    const full = RE_FULL.exec(line);
    if (full) {
      const ts = new Date(
        +full[1], +full[2] - 1, +full[3],
        to24h(full[4], +full[5]), +full[6],
      );
      const rest = full[7];
      const idx = rest.indexOf(' : ');
      if (idx > 0) {
        const text = rest.slice(idx + 3);
        push({ sender: rest.slice(0, idx), timestamp: ts, text, type: classify(text) });
      } else if (rest.endsWith(' :')) {
        push({ sender: rest.slice(0, -2), timestamp: ts, text: '', type: 'text' });
      } else {
        push({ sender: '', timestamp: ts, text: rest, type: 'system' });
      }
      continue;
    }

    // 4) 헤더 없는 시스템 줄 (PC 입장/퇴장 등)
    if (state.lastTs && RE_SYSTEM_LINE.test(line.trim())) {
      push({ sender: '', timestamp: state.lastTs, text: line.trim(), type: 'system' });
      continue;
    }

    // 5) 여러 줄 메시지: 이전 메시지에 이어붙이기
    const prev = state.last;
    if (prev && prev.type !== 'system') {
      prev.text += '\n' + line;
      prev.type = classify(prev.text);
    }
  }

  for (const m of out) m.text = m.text.replace(/\s+$/, '');
  return out;
}
