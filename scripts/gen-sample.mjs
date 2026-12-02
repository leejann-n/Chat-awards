// public/sample.txt 생성 스크립트 (안드로이드 형식, 시드 고정)
// 실행: node scripts/gen-sample.mjs
import { writeFileSync } from 'node:fs';

let seed = 20260311;
const rnd = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const chance = (p) => rnd() < p;

const NAMES = { night: '민준', laugh: '서연', long: '지호', photo: '하윤', quiet: '도현' };

// 대화 주제어 (조사 붙여 쓰는 형태 포함)
const TOPICS = ['치킨', '회식', '주말', '여행', '카페', '점심', '저녁', '퇴근', '월요일', '영화',
  '맥주', '약속', '생일', '야근', '연말', '크리스마스', '운동', '넷플릭스', '떡볶이', '월급'];
const josa = ['이', '을', '은', '도', '에서', '으로'];
const topic = () => pick(TOPICS);
const withJosa = (w) => w + pick(josa);

const GENERIC = [
  () => `${withJosa(topic())} 어때?`,
  () => `${topic()} 먹으러 갈 사람`,
  () => `이번 ${topic()} 같이 가자`,
  () => `${withJosa(topic())} 너무 기대된다`,
  () => `${topic()} 얘기 나온 김에 날짜 잡자`,
  () => `나는 ${topic()} 좋아`,
  () => `다들 ${withJosa(topic())} 괜찮아?`,
  () => `${topic()} 후기 올려줘`,
  () => `${withJosa(topic())} 벌써 기다려진다`,
  () => `${topic()} 하기 딱 좋은 날씨네`,
  () => `아 ${withJosa(topic())} 땡긴다`,
  () => `${topic()} 사진 보니까 또 가고 싶다`,
  () => `누가 ${topic()} 예약할래?`,
  () => `${withJosa(topic())} 빠지면 섭섭하지`,
];
const G = () => GENERIC[between(0, GENERIC.length - 1)]();

function textFor(p) {
  switch (p) {
    case 'laugh': {
      const k = 'ㅋ'.repeat(between(3, 14));
      return pick([
        () => k,
        () => `아 진짜 ${k}`,
        () => `${G()} ${k}`,
        () => `${k} 미쳤다 ${k}`,
        () => `헐 ${k} 대박`,
      ])();
    }
    case 'night':
      if (chance(0.6)) return G();
      return pick([
        () => '사는 게 뭘까 싶다',
        () => '새벽이라 그런가 생각이 많아지네',
        () => `${withJosa(topic())} 생각하다 잠이 안 온다 ㅋ`,
        () => '다들 자니?',
        () => '인생은 결국 타이밍이라고 생각해',
        () => G(),
        () => G(),
        () => '내일의 나는 오늘의 나를 원망하겠지 ㅋㅋ',
      ])();
    case 'long': {
      const pool = [
        () => `${withJosa(topic())} 관련해서 내 생각을 말하자면 일단 일정부터 확실하게 정해야 한다고 봐`,
        () => `지난번에도 ${withJosa(topic())} 때문에 한참 걸렸으니까 이번에는 미리 예약해 두자`,
        () => `다들 바쁜 건 알지만 한 해를 마무리하는 의미에서 한 번쯤은 모이는 게 좋겠어`,
        () => `예산은 인당 삼만 원 정도로 잡고 ${withJosa(topic())} 먼저 정한 뒤에 나머지를 맞춰보자`,
        () => `작년을 돌이켜보면 ${topic()} 하면서 웃고 떠든 시간이 제일 기억에 남더라`,
        () => `${topic()} 후보는 두 군데인데 하나는 역에서 가깝고 다른 하나는 조용해서 이야기하기 좋대`,
        () => `나는 이번 달에 ${withJosa(topic())} 때문에 정신이 없었는데 그래도 너희 덕분에 버텼어`,
        () => `솔직히 ${topic()} 계획은 내가 짜는 게 제일 빠르니까 의견만 모아서 정리해서 올려줄게`,
        () => `다음 주에 ${withJosa(topic())} 어려우면 그다음 주도 괜찮으니까 편한 날짜를 알려줘`,
        () => `올해는 ${topic()} 덕분에 다들 얼굴 볼 일이 많았으니 마무리도 제대로 하고 싶어`,
        () => `${withJosa(topic())} 정해지면 단톡방에 공지하고 투표로 확정하는 방식이 제일 깔끔할 것 같아`,
        () => `지난달 ${topic()} 때처럼 갑자기 취소되는 일이 없도록 미리 확인 연락을 돌리자`,
        () => `나는 ${topic()} 보다 ${topic()} 쪽이 더 끌리는데 다수결로 정해도 불만 없어`,
        () => `연말이라 가게마다 자리가 없을 테니 ${topic()} 장소는 늦어도 이번 주 안에 확정하자`,
        () => `요즘 ${withJosa(topic())} 자꾸 생각나는데 다 같이 가면 훨씬 재미있을 것 같아`,
        () => `각자 사정이 다르니까 ${topic()} 참석 여부만 간단히 답해주면 내가 알아서 조율할게`,
      ];
      const n = between(1, 2);
      const parts = [];
      const used = new Set();
      while (parts.length < n) {
        const i = between(0, pool.length - 1);
        if (used.has(i)) continue;
        used.add(i);
        parts.push(pool[i]());
      }
      return chance(0.4) ? parts.join('\n') : parts.join('. ') + '.';
    }
    case 'photo':
      return pick([
        () => `${topic()} 이거 봐`, () => '맛있겠지?', () => G(), () => `여기 ${topic()} 어때`, () => G(),
      ])();
    case 'quiet':
      return chance(0.5) ? pick([() => `${topic()} 콜`, () => `${withJosa(topic())} 좋다`, () => `나도 ${topic()} 갈래`])() : pick(['ㅇㅇ', 'ㄱㄱ', '오 좋다', '나도', '콜', '그래', '확인', '굿', '아 ㅋ']);
  }
}

// 사람별 말버릇: 말 끝이나 앞에 자주 붙인다 (말버릇 분석 확인용)
const PHRASES = {
  night: ['ㄹㅇ', '개웃기네', '아 근데'],
  laugh: ['미친', '실화냐', 'ㅇㅈ'],
  long: ['솔직히', '정리하면', '예산'],
  photo: ['사진각', '맛있겠다', '인생샷'],
  quiet: ['ㅇㅋ', '오키', 'ㅇㅇ'],
};
const PHRASE_RATE = { night: 0.5, laugh: 0.5, long: 0.55, photo: 0.5, quiet: 0.7 };

// 사건이 있었던 날: 그날만 대화량이 폭증하고 특정 단어가 자주 나온다 (월은 0부터)
const EVENTS = [
  { m: 2, d: 14, n: 9, words: ['화이트데이', '사탕', '초콜릿'] },
  { m: 4, d: 2, n: 11, words: ['제주도', '렌트카', '비행기'] },
  { m: 6, d: 19, n: 10, words: ['태풍', '정전', '대피'] },
  { m: 11, d: 25, n: 12, words: ['크리스마스', '케이크', '트리'] },
];
const MARATHON = { m: 8, d: 12, words: ['월드컵', '역전골', '수비'] }; // 5시간 넘게 이어진 중계 수다
let eventWords = null;

function eventText() {
  const w = pick(eventWords);
  return pick([
    () => `${withJosa(w)} 어떻게 됐어?`,
    () => `${w} 때문에 정신이 없다`,
    () => `와 ${w} 실화냐`,
    () => `${w} 얘기 들었어?`,
    () => `다들 ${w} 봤지`,
    () => `${w} 진짜 난리다`,
  ])();
}

function say(p) {
  let t = eventWords && chance(0.7) ? eventText() : textFor(p);
  if (!t.includes('\n') && chance(PHRASE_RATE[p])) {
    const ph = pick(PHRASES[p]);
    t = chance(0.5) ? `${ph} ${t}` : `${t} ${ph}`;
  }
  return t;
}

// 사람별 가중치 (발화 확률)와 답장 딜레이(초)
const WEIGHT = { night: 2.1, laugh: 1.7, photo: 1.2, long: 0.6, quiet: 0.45 };
const DELAY = {
  night: () => between(40, 300), laugh: () => between(20, 240), long: () => between(120, 600),
  photo: () => between(60, 500), quiet: () => between(3, 25),
};

// 관계 설계: 민준↔서연은 서로 바로 받아치는 단짝, 도현은 하윤에게만 자꾸 반응하고 하윤은 도현에게 반응하지 않는다.
function weightedPick(w, exclude, prev) {
  const ks = Object.keys(w).filter((k) => (k !== exclude || chance(0.2)) && !(prev === 'quiet' && k === 'photo'));
  const boost = (k) => ((prev === 'night' && k === 'laugh') || (prev === 'laugh' && k === 'night') ? 3 : 1);
  const total = ks.reduce((s, k) => s + w[k] * boost(k), 0);
  let r = rnd() * total;
  for (const k of ks) { r -= w[k] * boost(k); if (r <= 0) return k; }
  return ks[0];
}

const msgs = []; // { t: Date, who, kind, text }
const add = (t, who, kind, text = '') => msgs.push({ t: new Date(t), who, kind, text });

function makeMessage(who, t) {
  let kind = 'text';
  const r = rnd();
  if (who === 'photo') kind = r < 0.78 ? 'photo' : r < 0.82 ? 'video' : r < 0.86 ? 'emoticon' : 'text';
  else if (who === 'laugh') kind = r < 0.2 ? 'emoticon' : r < 0.23 ? 'photo' : 'text';
  else if (who === 'quiet') kind = r < 0.05 ? 'deleted' : r < 0.07 ? 'photo' : r < 0.1 ? 'emoticon' : 'text';
  else kind = r < 0.004 ? 'deleted' : r < 0.05 ? 'photo' : r < 0.1 ? 'emoticon' : 'text';
  add(t, who, kind, kind === 'text' ? say(who) : '');
  if (who === 'photo' && chance(0.55)) add(t + between(5, 40) * 1000, 'quiet', 'text', say('quiet')); // 도현의 짝사랑 반응
}

function session(day, hour, minute, starterWeights, bodyWeights, tail) {
  let t = new Date(2026, day.m, day.d, hour, minute, between(0, 59)).getTime();
  const n = between(3, 11);
  let prev = null;
  for (let i = 0; i < n; i++) {
    const who = i === 0 ? weightedPick(starterWeights) : weightedPick(bodyWeights, prev, prev);
    if (i > 0) t += DELAY[who]() * 1000;
    makeMessage(who, t);
    prev = who;
  }
  if (chance(0.35)) { // 민준·서연 단짝 핑퐁
    let a = 'night', b = 'laugh';
    for (let i = between(4, 9); i > 0; i--) {
      t += between(8, 50) * 1000;
      add(t, a, 'text', say(a));
      [a, b] = [b, a];
    }
  }
  if (tail && chance(0.45)) { // 사진 올리고 대화가 끊기는 패턴
    t += DELAY.photo() * 1000;
    add(t, 'photo', 'photo');
  }
}

// 5시간 넘게 이어지는 중계 수다 (연속 대화 기록)
function marathon() {
  eventWords = MARATHON.words;
  let t = new Date(2026, MARATHON.m, MARATHON.d, 14, 0, 0).getTime();
  const end = new Date(2026, MARATHON.m, MARATHON.d, 19, 40, 0).getTime();
  let prev = null;
  while (t < end) {
    const who = weightedPick(WEIGHT, prev, prev);
    makeMessage(who, t);
    prev = who;
    t += between(20, 150) * 1000;
  }
  eventWords = null;
}

// 입장 메시지
const join = (d, who) => msgs.push({ t: d, who, kind: 'join' });
for (const [i, w] of Object.keys(NAMES).entries()) join(new Date(2026, 0, 1, 10, i), w);

// 도현: 중간에 나갔다 다시 들어옴 (시스템 메시지 샘플)
msgs.push({ t: new Date(2026, 5, 14, 11, 0), who: 'quiet', kind: 'leave' });
msgs.push({ t: new Date(2026, 5, 14, 11, 20), who: 'quiet', kind: 'join' });

// 2025년 12월 말 조금: 연도 선택 화면 확인용 (기본은 메시지가 더 많은 2026년)
for (let dd = 26; dd <= 31; dd++) {
  for (let s = 0; s < 3; s++) {
    let t = new Date(2025, 11, dd, 19 + s, between(0, 50), 0).getTime();
    let prev = null;
    for (let i = 0; i < between(3, 6); i++) {
      const who = weightedPick(WEIGHT, prev, prev);
      t += DELAY[who]() * 1000;
      add(t, who, 'text', say(who));
      prev = who;
    }
  }
}

for (let d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
  const day = { m: d.getMonth(), d: d.getDate() };
  const ev = EVENTS.find((e) => e.m === day.m && e.d === day.d);
  if (day.m === MARATHON.m && day.d === MARATHON.d) { marathon(); continue; }
  const quietWeek = day.m === 3 && day.d >= 8 && day.d <= 14; // 4월 둘째 주: 찬바람
  if (quietWeek) { if (chance(0.3)) session(day, 21, between(0, 59), WEIGHT, WEIGHT, false); continue; }
  if (!ev && chance(0.08)) continue; // 조용한 날
  eventWords = ev ? ev.words : null;
  // 아침: 지호가 대화를 여는 경우가 많다
  if (chance(0.8)) session(day, 7, between(30, 59), { long: 14, laugh: 1, night: 1, photo: 1, quiet: 0.3 }, WEIGHT, false);
  if (chance(0.3)) session(day, 12, between(0, 40), { laugh: 2, night: 1, photo: 2, long: 1, quiet: 1 }, WEIGHT, false);
  if (chance(0.85)) session(day, between(19, 21), between(0, 59), { laugh: 2, night: 1, photo: 2, long: 1, quiet: 1 }, WEIGHT, true);
  if (chance(0.2)) session(day, between(0, 3), between(0, 40), { night: 7, laugh: 1, long: 0.3, photo: 0.3, quiet: 0.2 },
    { night: 5, laugh: 1.2, photo: 0.3, long: 0.3, quiet: 0.1 }, false);
  if (ev) for (let i = 0; i < ev.n; i++) session(day, between(9, 23), between(0, 59), WEIGHT, WEIGHT, false);
  eventWords = null;
}

msgs.sort((a, b) => a.t - b.t);

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const stamp = (t) => {
  const h = t.getHours();
  const ap = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${t.getFullYear()}년 ${t.getMonth() + 1}월 ${t.getDate()}일 ${ap} ${h12}:${String(t.getMinutes()).padStart(2, '0')}`;
};

const lines = ['카카오톡 대화', '저장한 날짜 : 2026년 12월 31일 오후 11:59', ''];
let lastDay = '';
for (const m of msgs) {
  const dk = `${m.t.getFullYear()}-${m.t.getMonth()}-${m.t.getDate()}`;
  if (dk !== lastDay) {
    lastDay = dk;
    lines.push('', `${m.t.getFullYear()}년 ${m.t.getMonth() + 1}월 ${m.t.getDate()}일 ${WD[m.t.getDay()]}요일`);
  }
  const name = NAMES[m.who];
  if (m.kind === 'join') lines.push(`${stamp(m.t)}: ${name}님이 들어왔습니다.`);
  else if (m.kind === 'leave') lines.push(`${stamp(m.t)}: ${name}님이 나갔습니다.`);
  else {
    const body = { photo: '사진', video: '동영상', emoticon: '이모티콘', deleted: '삭제된 메시지입니다.' }[m.kind] ?? m.text;
    lines.push(`${stamp(m.t)}, ${name} : ${body}`);
  }
}

writeFileSync(new URL('../public/sample.txt', import.meta.url), lines.join('\n') + '\n', 'utf8');
console.log('messages:', msgs.length);
