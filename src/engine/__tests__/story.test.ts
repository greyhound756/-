import { advanceWeek, advanceWeeks, migrateSave, pendingEvents, resolveStoryEvent, STORY_TEMPLATES } from '../index';
import { tradePlayer } from '../league/trades';
import { Rng } from '../rng';
import { checkInvariants, newGame } from './helpers';
import { en } from '../../i18n/en';
import type { GameState } from '../types';

const strings = en as Record<string, string>;

function answerAll(s: GameState, pick: (n: number) => number): number {
  let n = 0;
  for (const ev of pendingEvents(s)) {
    const agency = s.agencies[s.playerAgencyId];
    const options = ev.choices.map((c, i) => ({ c, i })).filter(({ c }) => c.cost <= agency.cash);
    if (!options.length) continue;
    resolveStoryEvent(s, ev.id, options[pick(options.length)].i);
    n++;
  }
  return n;
}

describe('story director', () => {
  test('every template has its texts', () => {
    const missing: string[] = [];
    for (const tpl of Object.values(STORY_TEMPLATES)) {
      const keys = [`story.${tpl.id}.title`, `story.${tpl.id}.body`, `story.${tpl.id}.ignore`];
      tpl.choices.forEach((ch, i) => {
        keys.push(`story.${tpl.id}.c${i}`, `story.${tpl.id}.o${i}`);
        if (ch.chance) keys.push(`story.${tpl.id}.o${i}f`);
      });
      for (const k of keys) if (!strings[k]) missing.push(k);
    }
    expect(missing).toEqual([]);
  });

  test('creates situations, auto-resolves ignored ones and keeps the world valid', () => {
    const s = newGame(7);
    let created = 0;
    for (let i = 0; i < 52 * 3; i++) created += advanceWeek(s).newEvents;
    expect(created).toBeGreaterThan(8);
    const resolved = s.story.events.filter((e) => e.resolved);
    expect(resolved.length).toBeGreaterThan(5);
    expect(resolved.every((e) => e.resolved!.auto)).toBe(true);
    expect(pendingEvents(s).length).toBeLessThanOrEqual(4);
    expect(checkInvariants(s)).toEqual([]);
  });

  test('answering situations applies costs and effects deterministically', () => {
    const run = () => {
      const s = newGame(11);
      s.agencies[s.playerAgencyId].cash = 5_000_000;
      const rng = new Rng(99);
      let answered = 0;
      for (let i = 0; i < 52 * 2; i++) {
        advanceWeek(s);
        answered += answerAll(s, (n) => rng.int(0, n - 1));
      }
      return { s, answered };
    };
    const a = run();
    const b = run();
    expect(a.answered).toBeGreaterThan(5);
    expect(a.s.agencies[a.s.playerAgencyId].cash).toBe(b.s.agencies[b.s.playerAgencyId].cash);
    expect(a.s.story.events.map((e) => e.templateId)).toEqual(b.s.story.events.map((e) => e.templateId));
    const manual = a.s.story.events.filter((e) => e.resolved && !e.resolved.auto);
    expect(manual.length).toBe(a.answered);
    for (const e of manual) expect(strings[e.resolved!.outcomeKey]).toBeTruthy();
    expect(checkInvariants(a.s)).toEqual([]);
  });

  test('refuses a choice the agency cannot afford', () => {
    const s = newGame(3);
    for (let i = 0; i < 60 && !pendingEvents(s).some((e) => e.choices.some((c) => c.cost > 0)); i++) {
      advanceWeek(s);
      for (const e of pendingEvents(s)) if (!e.choices.some((c) => c.cost > 0)) resolveStoryEvent(s, e.id, 0);
    }
    const ev = pendingEvents(s).find((e) => e.choices.some((c) => c.cost > 0));
    if (!ev) return; // world produced no paid choice; nothing to check
    const idx = ev.choices.findIndex((c) => c.cost > 0);
    s.agencies[s.playerAgencyId].cash = ev.choices[idx].cost - 1;
    expect(() => resolveStoryEvent(s, ev.id, idx)).toThrow();
  });

  test('trades keep rosters and contracts consistent', () => {
    const s = newGame(5);
    const rng = new Rng(1);
    let done = 0;
    for (const id of s.clubOrder.slice(0, 12)) {
      const p = s.players[s.clubs[id].roster[0]];
      const res = tradePlayer(s, rng, p);
      if (res) {
        done++;
        expect(p.clubId).toBe(res.to.id);
        expect(p.contract!.clubId).toBe(res.to.id);
        expect(res.back.clubId).toBe(res.from.id);
      }
    }
    expect(done).toBeGreaterThan(5);
    expect(checkInvariants(s)).toEqual([]);
  });

  test('league feels alive: news beyond champions and injuries', () => {
    const s = newGame(21);
    advanceWeeks(s, 52);
    const kinds = new Set(s.news.map((n) => n.key));
    expect(kinds.has('news.playerOfWeek')).toBe(true);
    expect(kinds.has('news.trade') || kinds.has('news.rumor')).toBe(true);
    for (const k of kinds) expect(strings[k]).toBeTruthy();
    for (const m of s.inbox) expect(strings[m.titleKey]).toBeTruthy();
  });

  test('migrates v1 saves', () => {
    const s = newGame(2) as Omit<GameState, "story"> & { story?: unknown; version: number };
    s.version = 1;
    delete s.story;
    for (const id in s.players) delete (s.players[id] as { morale?: number }).morale;
    const m = migrateSave(s as unknown as GameState);
    expect(m.story.events).toEqual([]);
    expect(Object.values(m.players).every((p) => p.morale === 60)).toBe(true);
    advanceWeeks(m, 5);
    expect(checkInvariants(m)).toEqual([]);
  });
});
