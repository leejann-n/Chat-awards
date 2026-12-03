import { describe, expect, it } from 'vitest';
import { analyzeFormat, formatReport, lineShape, platformGuess } from '../lib/report';

describe('파싱 실패 리포트 (대화 내용 없이 형식만)', () => {
  it('줄 형식에서 이름과 내용이 사라진다', () => {
    expect(lineShape('2026년 3월 5일 오후 3:24, 홍길동 : 안녕하세요 비밀번호는 abc123 입니다')).toBe('9999년 9월 9일 오후 9:99, 가 : 가 가 A999 가');
    expect(lineShape('[김철수] [오전 9:05] 내일 회의 몇 시에 해요?')).toBe('[가] [오전 9:99] 가 가 가 가 가?');
    expect(lineShape('2026년 3월 5일 목요일')).toBe('9999년 9월 9일 목요일');
  });
  it('긴 줄은 앞부분만, 이모지는 하나의 ?로', () => {
    expect(lineShape('가 '.repeat(100)).endsWith('…')).toBe(true);
    expect(lineShape('😀ㅋㅋ')).toBe('?가');
  });
  it('리포트 전체에 대화 속 낱말이 하나도 남지 않는다', () => {
    const raw = ['대학 동기 님과 카카오톡 대화', '저장한 날짜 : 2026-12-31', '', '2026년 3월 5일 오후 3:24, 홍길동 : 우리집 비밀번호 1234 010-1111-2222', '2026년 3월 5일 오후 3:25, 김영희 : 계좌 알려줘'].join('\n');
    const text = formatReport(analyzeFormat(raw, 'KakaoTalk_대학동기.txt'), 'android');
    for (const w of ['홍길동', '김영희', '비밀번호', '010-', '1111', '대학', '동기', '계좌', '우리집', 'KakaoTalk', '대학동기']) expect(text, w).not.toContain(w);
    expect(text).toContain('안드로이드');
    expect(text).toContain('9999년 9월 9일 오후 9:99');
  });
  it('인코딩·ZIP·줄바꿈 단서', () => {
    const d = analyzeFormat('﻿a\r\nb�\r\n', 'x.zip');
    expect(d).toMatchObject({ bom: true, crlf: true, brokenChars: 1, looksZip: true, ext: 'zip' });
  });
  it('기기 추정', () => {
    expect(platformGuess('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('iphone');
    expect(platformGuess('Mozilla/5.0 (Linux; Android 14; SM-S911N)')).toBe('android');
    expect(platformGuess('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('pc');
  });
});
