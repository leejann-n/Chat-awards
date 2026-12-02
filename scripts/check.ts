// 파서/통계 동작 확인: npx tsx scripts/check.ts
import { readFileSync } from 'node:fs';
import { parseKakao } from '../lib/parser';
import { computeStats } from '../lib/stats';

// 1) 형식별 파싱 확인
const pc = `카카오톡 대화
저장한 날짜 : 2026-03-05

--------------- 2026년 3월 5일 목요일 ---------------
[철수] [오후 3:24] 안녕
둘째 줄
[영희] [오전 12:05] 사진
홍길동님이 들어왔습니다.
[철수] [오후 12:30] 삭제된 메시지입니다.
`;
const android = `2026년 3월 5일 오후 3:24, 철수 : 안녕
이어지는 줄
2026년 3월 5일 오후 3:25, 영희 : 이모티콘
2026년 3월 5일 오후 3:26: 홍길동님이 나갔습니다.
2026년 3월 5일 오후 3:27, 철수 : 동영상
`;
const ios = `2026. 3. 5. 오후 3:24, 철수 : 안녕 : 콜론 포함
2026. 3. 5. 오전 12:30, 영희 : 사진 3장
2026. 3. 5. 오후 3:26, 홍길동님이 들어왔습니다.
`;
for (const [name, src] of [['PC', pc], ['Android', android], ['iPhone', ios]] as const) {
  console.log(`--- ${name}`);
  for (const m of parseKakao(src)) {
    const t = m.timestamp;
    console.log(
      `${t.getMonth() + 1}/${t.getDate()} ${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`,
      m.type.padEnd(8), JSON.stringify(m.sender), JSON.stringify(m.text),
    );
  }
}

// 2) 샘플 파일 파싱 + 통계
const msgs = parseKakao(readFileSync('public/sample.txt', 'utf8'));
const types: Record<string, number> = {};
for (const m of msgs) types[m.type] = (types[m.type] ?? 0) + 1;
console.log('\n--- sample.txt', msgs.length, types);
const s = computeStats(msgs);
console.log({
  total: s.totalMessages, people: s.participants, busiest: s.busiestDay, totalK: s.totalK,
});
console.log('monthly', s.monthly.map((m) => `${m.month.slice(5)}:${m.count}`).join(' '));
console.log('topWords', s.topWords.map((w) => `${w.word}(${w.count})`).join(' '));
console.log('heatmap rows(일~토):');
s.heatmap.forEach((r, i) => console.log('일월화수목금토'[i], r.join(' ')));
for (const a of s.awards) {
  console.log(
    a.emoji, a.title.padEnd(8),
    a.top3.map((e) => `${e.sender} ${e.value}${a.unit}`).join(' > ') || '(해당자 없음)',
  );
}
