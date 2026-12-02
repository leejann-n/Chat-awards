// 샘플 분석 결과 확인: npx tsx scripts/check.ts [파일경로]
import { readFileSync } from 'node:fs';
import { parseKakao } from '../lib/parser';
import { computeStats } from '../lib/stats';

const file = process.argv[2] ?? 'public/sample.txt';
const t0 = performance.now();
const msgs = parseKakao(readFileSync(file, 'utf8'));
const t1 = performance.now();
const s = computeStats(msgs);
const t2 = performance.now();

console.log(`${file}: ${msgs.length}건 (파싱 ${Math.round(t1 - t0)}ms, 분석 ${Math.round(t2 - t1)}ms)`);
console.log('연도', s.years.map((y) => `${y.year}:${y.count}`).join(' '), '→ 선택', s.year);
console.log({ total: s.totalMessages, people: s.participants, busiest: s.busiestDay, totalK: s.totalK });
console.log('topWords', s.topWords.map((w) => `${w.word}(${w.count})`).join(' '));

console.log('\n── 상');
for (const a of s.awards) {
  console.log(
    a.emoji, a.title.padEnd(9),
    a.winner ? `${a.winner.sender} ${a.winner.value}${a.unit}${a.coWinners.length ? ` 공동:${a.coWinners.join(',')}` : ''}` : '(없음)',
    a.detail ? `| ${a.detail}` : '', a.special ? `| ${a.special}` : '',
  );
}

console.log('\n── 말버릇 · 웃음 · 시간 · 주도권');
for (const p of s.personas) {
  console.log(
    p.name.padEnd(4), `말버릇 ${JSON.stringify(p.phrases)}`,
    `| ${p.laugh.style}(${p.laugh.desc})`, `| ${p.chrono.label}(${p.chrono.desc})`,
    `| ${p.initiative ? `${p.initiative.label} 열기${p.initiative.openPct}%` : '-'}`,
  );
}

console.log('\n── 올해의 사건');
for (const e of s.events) {
  console.log(e.date, `${e.count}개 (평소 ${e.ratio}배)`, `최다 ${e.topSpeaker.name} ${e.topSpeaker.count}`, JSON.stringify(e.words));
}
console.log('조용했던 기간', s.quiet);
console.log('최장 연속 대화', s.streak && {
  start: s.streak.start.toLocaleString('ko-KR'), minutes: s.streak.minutes, messages: s.streak.messages, people: s.streak.people,
});
console.log('그래프', s.graph && { nodes: s.graph.nodes.length, edges: s.graph.edges.length, pair: s.graph.pair });
