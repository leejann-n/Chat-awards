'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { ChatStats } from '@/lib/model';
import { AWARD_BY_ID } from '@/lib/awards';
import { candidatesFor, creditsFor, epithetFor, grandPrize, roomLabel } from '@/lib/broadcast';
import { fallbackEvent, fallbackPerson, fallbackProphecy, type AiEventTitle, type AiPerson, type AiProphecy, type AiState } from '@/lib/ai';
import { short } from '@/lib/copy';
import * as sfx from '@/lib/sfx';
import { track } from '@/lib/analytics';
import { device, effectiveSound, setShotHandler, useDevice, type ThemePart } from '@/lib/device';
import { meFor } from '@/lib/personal';
import { renderStoryPng, shareOrSave } from '@/lib/share';
import { MeAwards, MeFuture, MeIntro, MeRecord, Who } from './MeCards';
import AwardCard, { type WonAward } from './AwardCard';
import { Busiest, Heat, Opening, Words } from './StatCards';
import { Credits, Curtain, Entrance, Interlude, creditsDuration, entranceDuration } from './Stage';
import { Events, GraphCard, PersonaCard, Quiet, StreakCard } from './StoryCards';
import { AiWait, PersonAward, Prophecy, Quotes } from './AiCards';
import Grand from './Grand';
import Ending from './Ending';

type PartId = 'open' | 'me' | 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'grand' | 'credits';

const PARTS: Record<PartId, { no: string; title: string; sub: string }> = {
  open: { no: '', title: '개막', sub: '' },
  me: { no: '나만의 결산', title: '', sub: '내가 받은 상과 기록만 모았습니다' },
  p1: { no: '1부', title: '올해의 기록', sub: '숫자로 돌아보는 한 해를 먼저 만나보겠습니다' },
  p2: { no: '2부', title: '올해의 사건', sub: '평소와는 달랐던 그날들입니다' },
  p3: { no: '3부', title: '부문별 시상', sub: '후보는 부문마다 세 분씩입니다' },
  p4: { no: '4부', title: '관계 부문', sub: '누가 누구에게 반응했는지, 기록이 말해 줍니다' },
  p5: { no: '특별 부문', title: '우리는 이런 사람들', sub: '숫자 너머의 한 사람 한 사람을 소개합니다' },
  grand: { no: '대상', title: '올해의 대상 발표', sub: '오늘의 주인공이 가려집니다' },
  credits: { no: '', title: '엔딩 크레딧', sub: '' },
};

type Kind =
  | { k: 'curtain' }
  | { k: 'who' }
  | { k: 'meIntro' } | { k: 'meRecord' } | { k: 'meAwards' } | { k: 'mePersona' } | { k: 'meToast' } | { k: 'meFuture' }
  | { k: 'entrance' }
  | { k: 'interlude'; of: PartId }
  | { k: 'open' } | { k: 'busiest' } | { k: 'heat' } | { k: 'words' } | { k: 'streak' }
  | { k: 'events' } | { k: 'quiet' }
  | { k: 'award'; a: WonAward }
  | { k: 'graph' }
  | { k: 'persona'; i: number }
  | { k: 'toast'; i: number }
  | { k: 'quotes'; offset: number }
  | { k: 'prophecy' }
  | { k: 'grand' }
  | { k: 'credits' }
  | { k: 'end' };
type Card = Kind & { part: PartId };

type SkipRef = MutableRefObject<(() => void) | null>;

// 중계 모드: 카드마다 머무는 시간(ms). null이면 자동으로 넘기지 않는다.
function autoMs(c: Card, ctx: { cands: number; credits: number }): number | null {
  switch (c.k) {
    case 'curtain': return 6500;
    case 'who': return 4500;
    case 'entrance': return entranceDuration(ctx.cands);
    case 'interlude': return null; // 전환 화면은 스스로 넘어간다
    case 'award': return 12500;
    case 'grand': return 19000;
    case 'events': return 9500;
    case 'persona': return 8000;
    case 'toast': return 7500;
    case 'prophecy': return 11000;
    case 'credits': return (creditsDuration(ctx.credits) + 2) * 1000;
    case 'end': return null;
    default: return 6500;
  }
}

export default function Ceremony({ stats: baseStats, ai, room, onRestart, onYear }: {
  stats: ChatStats; ai: AiState; room: string; onRestart: () => void; onYear: (y: number) => void;
}) {
  // AI가 고른 수상 소감이 오면 규칙 기반 소감 대신 쓴다 (후보 중에서만 고른 것)
  const stats = useMemo(
    () => (ai.data.speeches ? { ...baseStats, speeches: { ...baseStats.speeches, ...ai.data.speeches } } : baseStats),
    [baseStats, ai.data.speeches],
  );
  const cands = useMemo(() => candidatesFor(stats), [stats]);
  const grand = useMemo(() => grandPrize(stats), [stats]);
  const credits = useMemo(() => creditsFor(stats, grand?.winner.name), [stats, grand]);

  const [me, setMe] = useState<string | null>(null);
  const [skipWho, setSkipWho] = useState(false);
  const [meMode, setMeMode] = useState(false); // 영수증에서 "나만의 결산 보기"로 들어온 상태
  const meData = useMemo(() => (me ? meFor(stats, me) : null), [stats, me]);
  const myProphecy = useMemo(() => {
    if (!meData || !ai.on) return null;
    const i = stats.people.findIndex((p) => p.name === meData.name);
    return i >= 0 && i < 6 ? i : null; // 예언 카드에 실린 사람만
  }, [stats, meData, ai.on]);

  const cards = useMemo<Card[]>(() => {
    const list: Card[] = [];
    const add = (part: PartId, kind: Kind) => list.push({ ...kind, part } as Card);
    const interlude = (of: PartId) => add(of, { k: 'interlude', of });

    const addMe = () => {
      if (!meData) return;
      interlude('me');
      add('me', { k: 'meIntro' });
      add('me', { k: 'meRecord' });
      add('me', { k: 'meAwards' });
      if (meData.persona) add('me', { k: 'mePersona' });
      if (ai.on && ai.data.people?.some((x) => x.name === meData.name)) add('me', { k: 'meToast' });
      if (myProphecy !== null) add('me', { k: 'meFuture' });
    };
    if (meMode) {
      if (!meData) add('me', { k: 'who' });
      addMe();
      add('credits', { k: 'end' });
      return list;
    }

    add('open', { k: 'curtain' });
    if (!meData && !skipWho) add('open', { k: 'who' });
    if (cands.list.length) add('open', { k: 'entrance' });

    interlude('p1');
    add('p1', { k: 'open' });
    if (stats.busiestDay) add('p1', { k: 'busiest' });
    add('p1', { k: 'heat' });
    if (stats.topWords.length) add('p1', { k: 'words' });
    if (stats.streak) add('p1', { k: 'streak' });

    if (stats.events.length || stats.quiet) {
      interlude('p2');
      if (stats.events.length) add('p2', { k: 'events' });
      if (stats.quiet) add('p2', { k: 'quiet' });
    }

    const won = stats.awards.filter((a) => a.winner) as WonAward[];
    const person = won.filter((a) => AWARD_BY_ID.get(a.id)?.spreadable);
    const relation = won.filter((a) => !AWARD_BY_ID.get(a.id)?.spreadable);
    if (person.length) {
      interlude('p3');
      for (const a of person) add('p3', { k: 'award', a });
    }
    if (relation.length || stats.graph) {
      interlude('p4');
      for (const a of relation) add('p4', { k: 'award', a });
      if (stats.graph) add('p4', { k: 'graph' });
    }

    if (stats.personas.length) {
      interlude('p5');
      stats.personas.forEach((_, i) => {
        add('p5', { k: 'persona', i });
        if (ai.on) add('p5', { k: 'toast', i }); // AI가 실패해도 기본 멘트로 대체
      });
    }
    // 명대사: 결과가 오기 전엔 대기 카드, 실패하면 카드를 뺀다
    if (ai.on && ai.status.quotes !== 'failed') {
      const q = ai.data.quotes ?? [];
      add('p5', { k: 'quotes', offset: 0 });
      if (q.length > 3) add('p5', { k: 'quotes', offset: 3 });
    }

    if (grand) {
      interlude('grand');
      add('grand', { k: 'grand' });
    }
    addMe();
    if (ai.on) add('credits', { k: 'prophecy' });
    add('credits', { k: 'credits' });
    add('credits', { k: 'end' });
    return list;
  }, [stats, ai.on, ai.status, ai.data.quotes, ai.data.people, cands, grand, meData, meMode, skipWho, myProphecy]);

  const [idx, setIdx] = useState(0);
  const sound = useDevice(effectiveSound); // 🔈 토글과 기기의 음량 버튼이 같은 상태를 본다
  const [auto, setAuto] = useState(false);
  const skipRef: SkipRef = useRef(null);
  const [back, setBack] = useState(false); // 마지막 이동이 뒤로였는지 (뒤로 갈 때는 전환 화면이 자동으로 넘어가지 않는다)
  const last = cards.length - 1;

  const advance = useCallback(() => {
    skipRef.current = null;
    setBack(false);
    setIdx((i) => Math.min(i + 1, last));
  }, [last]);
  const next = useCallback(() => {
    if (skipRef.current) { skipRef.current(); return; } // 시상 연출 중에는 먼저 발표
    advance();
  }, [advance]);
  const prev = useCallback(() => {
    skipRef.current = null;
    setBack(true);
    setIdx((i) => Math.max(i - 1, 0));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  const card = cards[Math.min(idx, last)];

  // 중계 모드: 탭 없이 카드가 알아서 넘어간다
  useEffect(() => {
    if (!auto) return;
    const ms = autoMs(card, { cands: cands.list.length + (cands.more > 0 ? 1 : 0), credits: credits.rows.length });
    if (ms === null) return;
    const t = setTimeout(advance, ms);
    return () => clearTimeout(t);
  }, [auto, card, idx, advance, cands, credits]);

  // 화면을 떠날 때 소리를 정리
  useEffect(() => () => sfx.silence(), []);

  // AI 결과 → 화면용 데이터. 결과가 없거나 확실하지 않으면 통계 기반 기본 문구를 쓴다.
  const eventTitles = useMemo(() => {
    const m = new Map<string, AiEventTitle>();
    for (const e of stats.events) m.set(e.date, ai.data.events?.find((x) => x.date === e.date) ?? fallbackEvent(e));
    if (ai.status.events === 'loading') m.clear();
    return m;
  }, [stats.events, ai.data.events, ai.status.events]);
  const personAward = (i: number): AiPerson => {
    const name = stats.personas[i].name;
    return ai.data.people?.find((x) => x.name === name) ?? fallbackPerson(name, epithetFor(stats, name));
  };
  const prophecies = useMemo<AiProphecy[]>(
    () => stats.people.slice(0, 6).map((p, i) => {
      const facts = stats.personas.find((x) => x.name === p.name);
      const f = facts ? [facts.laugh.style, facts.chrono.label, facts.initiative?.label ?? ''] : [];
      return ai.data.prophecy?.find((x) => x.name === p.name) ?? fallbackProphecy(p.name, f, i);
    }),
    [stats, ai.data.prophecy],
  );
  const part = PARTS[card.part];
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const storyRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = (t: string) => {
    setNote(t);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(''), 3200);
  };

  // 지금 보이는 카드를 1080x1920 PNG로: 모바일이면 공유 시트, 아니면 파일 저장
  // keepPlaying: 기기의 스크린샷 버튼으로 찍을 때는 중계와 소리를 끊지 않는다
  async function saveCard(keepPlaying = false): Promise<Blob | null> {
    const phone = storyRef.current?.closest('.phone') as HTMLElement | null;
    if (!phone || saving) return null;
    setSaving(true);
    if (!keepPlaying) {
      setAuto(false);
      sfx.silence();
    }
    try {
      const blob = await renderStoryPng(phone, { exclude: '.bars, .hud, .tap-hint, .confetti, .fireworks, .save-note, .statusbar, .island, .vol, .glare, .shot-flash, .shot-thumb', snapRoot: phone });
      const r = await shareOrSave(blob, `${stats.year}-시상식-${String(idx + 1).padStart(2, '0')}.png`, `${stats.year} ${roomLabel(room)} 시상식`);
      flash(r === 'shared' ? '공유했어요' : r === 'saved' ? '이미지로 저장했어요' : '');
      track('card_saved', { part: card.part });
      return blob;
    } catch {
      flash('이미지 저장에 실패했어요. 다시 시도해 주세요.');
      return null;
    } finally {
      setSaving(false);
    }
  }
  const canSave = card.k !== 'credits' && card.k !== 'who' && card.k !== 'end';
  const toggleAuto = () => setAuto((v) => !v);
  const toggleSound = () => device.toggleSound();

  // 기기의 스크린샷(전원 + 음량↓, S 키)이 지금 카드를 이 저장 기능으로 찍게 연결
  useEffect(() => {
    setShotHandler(() => saveCard(true));
    return () => setShotHandler(null);
  });

  // 폰 안팎의 분위기(배경 테마 · 무대 조명 · 다이내믹 아일랜드 · 배터리)를 지금 부에 맞춘다
  useEffect(() => {
    const theme: Record<PartId, ThemePart> = { open: 'open', me: 'me', p1: 'p1', p2: 'p2', p3: 'p3', p4: 'p4', p5: 'p4', grand: 'grand', credits: 'credits' };
    device.setTheme(theme[card.part]);
    device.setLive(card.k === 'curtain' ? '개막' : card.k === 'end' ? '' : card.part === 'grand' ? '대상 발표' : card.part === 'credits' ? '엔딩 크레딧' : [PARTS[card.part].no, PARTS[card.part].title].filter(Boolean).join(' ') || '중계 중');
    device.setProgress(last > 0 ? idx / last : 0);
  }, [card, idx, last]);
  useEffect(() => () => { device.setLive(''); }, []);

  return (
    <div
      className="screen story"
      ref={storyRef}
      data-part={card.part}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if ((e.clientX - r.left) / r.width < 0.3) prev();
        else next();
      }}
    >
      <div className="bars" aria-hidden>
        {cards.map((_, i) => <i key={i} className={i < idx ? 'on' : i === idx ? 'cur' : ''} />)}
      </div>

      {card.k !== 'end' && (
        <div className={`hud${card.k === 'curtain' ? ' hud-min' : ''}`} onClick={stop}>
          {card.k !== 'curtain' && (
            <>
              <span className="live"><i aria-hidden />생중계</span>
              <span className="hud-part">{[part.no, part.title].filter(Boolean).join(' ')}</span>
            </>
          )}
          <span className="hud-btns">
            {canSave && (
              <button type="button" disabled={saving} aria-label="이 카드를 이미지로 저장" title="이 카드 저장" onClick={() => void saveCard()}>
                {saving ? '…' : '📷 저장'}
              </button>
            )}
            <button
              type="button" className={auto ? 'on' : ''} aria-pressed={auto}
              aria-label={auto ? '중계 모드 끄기' : '중계 모드 켜기 (자동으로 넘어갑니다)'}
              title="중계 모드"
              onClick={toggleAuto}
            >
              {auto ? '❚❚ 중계' : '▶ 중계'}
            </button>
            <button
              type="button" className={sound ? 'on' : ''} aria-pressed={sound}
              aria-label={sound ? '효과음 끄기' : '효과음 켜기'}
              title="효과음"
              onClick={toggleSound}
            >
              {sound ? '🔊' : '🔈'}
            </button>
          </span>
        </div>
      )}

      {card.k === 'who' && <Who key={idx} stats={stats} onPick={(n) => setMe(n)} onSkip={() => (meMode ? setMeMode(false) : setSkipWho(true))} />}
      {card.k === 'meIntro' && meData && <MeIntro key={idx} me={meData} year={stats.year} />}
      {card.k === 'meRecord' && meData && <MeRecord key={idx} me={meData} />}
      {card.k === 'meAwards' && meData && <MeAwards key={idx} me={meData} />}
      {card.k === 'mePersona' && meData?.persona && <PersonaCard key={idx} p={meData.persona} stats={stats} />}
      {card.k === 'meToast' && meData && <PersonAward key={idx} p={ai.data.people!.find((x) => x.name === meData.name)!} guess={false} />}
      {card.k === 'meFuture' && myProphecy !== null && <MeFuture key={idx} year={stats.year + 1} p={prophecies[myProphecy]} />}
      {card.k === 'curtain' && <Curtain key={idx} s={stats} room={room} onYear={onYear} />}
      {card.k === 'entrance' && <Entrance key={idx} list={cands.list} more={cands.more} />}
      {card.k === 'interlude' && (
        <Interlude
          key={idx}
          part={PARTS[card.of].no || PARTS[card.of].title}
          title={PARTS[card.of].no ? PARTS[card.of].title : ''}
          sub={PARTS[card.of].sub}
          auto={!back}
          onAuto={advance}
        />
      )}
      {card.k === 'open' && <Opening key={idx} s={stats} />}
      {card.k === 'busiest' && <Busiest key={idx} s={stats} />}
      {card.k === 'heat' && <Heat key={idx} s={stats} />}
      {card.k === 'words' && <Words key={idx} s={stats} />}
      {card.k === 'streak' && stats.streak && <StreakCard key={idx} s={stats.streak} />}
      {card.k === 'events' && <Events key={idx} items={stats.events} ai={ai.on ? { titles: eventTitles, loading: ai.status.events === 'loading' } : undefined} />}
      {card.k === 'quiet' && stats.quiet && <Quiet key={idx} q={stats.quiet} />}
      {card.k === 'award' && <AwardCard key={idx} a={card.a} stats={stats} skipRef={skipRef} />}
      {card.k === 'graph' && stats.graph && <GraphCard key={idx} g={stats.graph} />}
      {card.k === 'persona' && <PersonaCard key={idx} p={stats.personas[card.i]} stats={stats} />}
      {card.k === 'toast' && <PersonAward key={idx} p={personAward(card.i)} guess={ai.status.people !== 'done'} />}
      {card.k === 'quotes' && (ai.data.quotes
        ? <Quotes key={idx} items={ai.data.quotes.slice(card.offset, card.offset ? 5 : 3)} offset={card.offset} />
        : <AiWait key={idx} title="올해의 명대사" line="심사위원들이 후보 100개를 읽고 있습니다…" />)}
      {card.k === 'prophecy' && (ai.status.prophecy === 'loading' && !ai.data.prophecy
        ? <AiWait key={idx} title={`${stats.year + 1} 단톡방 예언`} line="점쟁이가 수정구슬을 닦는 중입니다…" />
        : <Prophecy key={idx} year={stats.year + 1} items={prophecies} />)}
      {card.k === 'grand' && <Grand key={idx} stats={stats} skipRef={skipRef} />}
      {card.k === 'credits' && (
        <Credits key={idx} s={stats} room={room} rows={credits.rows} more={credits.more} grand={grand?.winner.name} onEnd={advance} />
      )}
      {note && <p className="save-note" role="status">{note}</p>}
      {card.k === 'end' && (
        <Ending
          key={idx} s={stats} room={short(roomLabel(room), 12)} grand={grand?.winner.name}
          inMe={meMode}
          onReplay={() => { setBack(true); setMeMode(false); setIdx(0); }}
          onPersonal={() => { setBack(false); setMeMode(true); setIdx(0); }}
          onRestart={onRestart}
        />
      )}
    </div>
  );
}
