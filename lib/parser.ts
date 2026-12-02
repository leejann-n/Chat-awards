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
// 오전/오후가 없으면 24시간제("15:24")로 읽는다. 구분자가 ", "이면 대화, ": "이면 시스템 메시지.
const RE_FULL = new RegExp(
  String.raw`^${DATE} (?:(오전|오후) )?(\d{1,2}):(\d{2})(,\s|:\s|\s)(.*)$`,
);
// 헤더 없는 시스템 줄 (PC 입장/퇴장 등). 본문 속 "집에 들어왔습니다." 같은 줄과 구분하려고 "…님"이 들어간 문장만 인정한다.
const RE_SYSTEM_LINE =
  /님(?:이|을|께서|도)?\s?.*?(?:들어왔습니다|나갔습니다|초대했습니다|내보냈습니다|내보내졌습니다|방장이 되었습니다|퇴장했습니다|입장했습니다)\.?$|^채팅방 관리자가 .*가렸습니다\.?$|^방장이 .*(?:내보냈습니다|되었습니다)\.?$/;

// 새 메시지 헤더의 시각이 직전 메시지보다 이만큼 넘게 과거면 본문에 붙여넣은 인용으로 본다
const MAX_BACKWARD_MS = 60 * 60 * 1000;

function to24h(ampm: string | undefined, h: number): number {
  if (!ampm) return h;
  if (ampm === '오전') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

export function classify(text: string): MessageType {
  const t = text.trim();
  if (t === '사진' || /^사진 \d+장$/.test(t)) return 'photo';
  if (t === '이모티콘' || t === '(이모티콘)' || /^이모티콘 : .+$/.test(t)) return 'emoticon';
  if (t === '동영상') return 'video';
  if (t === '삭제된 메시지입니다.' || t === '삭제된 메시지입니다') return 'deleted';
  if (/^채팅방 관리자가 메시지를 가렸습니다\.?$/.test(t)) return 'deleted';
  return 'text';
}

// 날짜 구분선이 없는 PC 파일을 위한 기준 날짜: 파일 어딘가의 첫 날짜, 없으면 저장 날짜 헤더, 그것도 없으면 오늘
function fallbackDate(raw: string): { y: number; m: number; d: number } {
  const a = new RegExp(DATE).exec(raw);
  if (a) return { y: +a[1], m: +a[2], d: +a[3] };
  const b = /(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (b) return { y: +b[1], m: +b[2], d: +b[3] };
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
}

export function parseKakao(raw: string, onProgress?: (fraction: number) => void): ChatMessage[] {
  const lines = raw.replace(/^﻿/, '').split(/\r?\n/);
  const out: ChatMessage[] = [];

  let curDate: { y: number; m: number; d: number } | null = null;
  let guessedDate = false; // 날짜 구분선 없이 추정한 날짜를 쓰는 중
  let lastPcMinutes = -1;
  // 이어붙일 대상 / 마지막 시각 (클로저에서 갱신하므로 객체로 보관)
  const state: { last: ChatMessage | null; lastTs: Date | null } = {
    last: null,
    lastTs: null,
  };

  const push = (msg: ChatMessage) => {
    msg.sender = msg.sender.trim();
    out.push(msg);
    state.last = msg;
    state.lastTs = msg.timestamp;
  };
  // 새 메시지 헤더가 본문 속 인용처럼 과거로 튀면 헤더로 받아들이지 않는다
  const plausible = (ts: Date) =>
    !state.lastTs || ts.getTime() >= state.lastTs.getTime() - MAX_BACKWARD_MS;

  const step = Math.max(1, Math.floor(lines.length / 50));
  for (let li = 0; li < lines.length; li++) {
    if (onProgress && li % step === 0) onProgress(li / lines.length);
    const line = lines[li];
    const trimmed = line.trim();

    // 1) 날짜 구분선 (PC의 ---- 형식은 항상, 요일만 있는 줄은 앞이 빈 줄일 때만)
    const sep = RE_SEP.exec(trimmed);
    if (sep && (trimmed.startsWith('-') || (line.includes('요일') && (li === 0 || lines[li - 1].trim() === '')))) {
      curDate = { y: +sep[1], m: +sep[2], d: +sep[3] };
      guessedDate = false;
      lastPcMinutes = -1;
      state.last = null;
      continue;
    }

    // 2) PC: [이름] [오후 3:24] 메시지
    const pc = RE_PC.exec(line);
    if (pc) {
      if (!curDate) { curDate = fallbackDate(raw); guessedDate = true; }
      const minutes = to24h(pc[2], +pc[3]) * 60 + +pc[4];
      // 구분선 없이 시각이 거꾸로 가면 다음 날로 본다
      if (guessedDate && lastPcMinutes >= 0 && minutes < lastPcMinutes - 60) {
        const nextDay: Date = new Date(curDate.y, curDate.m - 1, curDate.d + 1);
        curDate = { y: nextDay.getFullYear(), m: nextDay.getMonth() + 1, d: nextDay.getDate() };
      }
      const ts = new Date(curDate.y, curDate.m - 1, curDate.d, to24h(pc[2], +pc[3]), +pc[4]);
      if (guessedDate || plausible(ts)) {
        lastPcMinutes = minutes;
        push({ sender: pc[1], timestamp: ts, text: pc[5], type: classify(pc[5]) });
        continue;
      }
    }

    // 3) 안드로이드 / 아이폰
    const full = RE_FULL.exec(line);
    if (full) {
      const ts = new Date(+full[1], +full[2] - 1, +full[3], to24h(full[4], +full[5]), +full[6]);
      if (plausible(ts)) {
        const sepStyle = full[7];
        const rest = full[8];
        const idx = rest.indexOf(' : ');
        if (sepStyle.startsWith(':')) {
          push({ sender: '', timestamp: ts, text: rest, type: 'system' }); // "시각: 영희님이 들어왔습니다."
        } else if (idx > 0) {
          const text = rest.slice(idx + 3);
          push({ sender: rest.slice(0, idx), timestamp: ts, text, type: classify(text) });
        } else if (rest.endsWith(' :')) {
          push({ sender: rest.slice(0, -2), timestamp: ts, text: '', type: 'text' });
        } else {
          push({ sender: '', timestamp: ts, text: rest, type: 'system' });
        }
        continue;
      }
    }

    // 4) 헤더 없는 시스템 줄 (PC 입장/퇴장 등)
    if (state.lastTs && RE_SYSTEM_LINE.test(trimmed)) {
      push({ sender: '', timestamp: state.lastTs, text: trimmed, type: 'system' });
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
  onProgress?.(1);
  return out;
}
