import {
  advanceWeek,
  bluff,
  evaluateOffer,
  extensionBlocker,
  pendingEvents,
  pitchBlocker,
  resolveStoryEvent,
  pitchPlayer,
  requestTrade,
  sendOffer,
  startExtension,
  tradeRequestBlocker,
} from '../index';
import { contractEndSeason } from '../contracts/contracts';
import { CONTRACT } from '../config/economy';
import { CALENDAR } from '../config/league';
import { Rng } from '../rng';
import { checkInvariants, newGame } from './helpers';
import { en } from '../../i18n/en';
import type { GameState, Negotiation } from '../types';

const strings = en as Record<string, string>;

const clientsOf = (s: GameState) => s.agencies[s.playerAgencyId].clients.map((id) => s.players[id]);

/** A simple agent bot: recruits, answers situations, opens extensions, meets the club halfway, sometimes bluffs. */
function agentWeek(s: GameState, rng: Rng): void {
  const agency = s.agencies[s.playerAgencyId];
  if (agency.clients.length < 8) {
    const pool = Object.values(s.players).filter((p) => (p.level === 'fa' || p.level === 'main') && p.age < 32 && !pitchBlocker(s, p));
    if (pool.length) pitchPlayer(s, pool[rng.int(0, pool.length - 1)].id, 'discount');
  }
  for (const ev of pendingEvents(s)) {
    const i = ev.choices.findIndex((c) => c.cost <= agency.cash);
    if (i >= 0) resolveStoryEvent(s, ev.id, i);
  }
  for (const p of clientsOf(s)) {
    if (!extensionBlocker(s, p) && rng.chance(0.3)) {
      try {
        startExtension(s, p.id);
      } catch {
        /* club not interested */
      }
    }
  }
  for (const n of s.negotiations.filter((x) => x.status === 'open')) {
    if (s.players[n.playerId].agencyId !== s.playerAgencyId) continue;
    if (!n.bluffed && rng.chance(0.15)) bluff(s, n.id);
    if (n.status !== 'open') continue;
    const salary = Math.round((n.counter.salary + n.last.salary) / 2);
    sendOffer(s, n.id, { salary, years: n.counter.years, bonus: 0, ntc: 'none' });
  }
}

function firstNegotiation(seed: number): { s: GameState; n: Negotiation } {
  const s = newGame(seed);
  // Jump to the last season of someone's deal, before free agency.
  s.date.week = 20;
  const p = clientsOf(s).find((x) => x.contract && x.clubId && x.level === 'main');
  if (!p) throw new Error('no client on a main roster');
  p.contract!.salaries = p.contract!.salaries.slice(0, s.date.season - p.contract!.startSeason + 1);
  expect(contractEndSeason(p.contract!)).toBe(s.date.season);
  // Force interest past the random gate.
  for (let i = 0; i < 20; i++) {
    try {
      return { s, n: startExtension(s, p.id) };
    } catch {
      s.cooldowns = {};
    }
  }
  throw new Error('extension never opened');
}

describe('negotiation', () => {
  test('chances move the right way with salary', () => {
    const { s, n } = firstNegotiation(5);
    let prev = { team: 1, client: 0 };
    for (let k = 0.6; k <= 1.6; k += 0.1) {
      const ch = evaluateOffer(s, n, { salary: Math.round(n.clientAsk * k), years: n.clubYears, bonus: 0, ntc: 'none' });
      expect(ch.team).toBeLessThanOrEqual(prev.team);
      expect(ch.client).toBeGreaterThanOrEqual(prev.client);
      prev = ch;
    }
    const ntc = evaluateOffer(s, n, { ...n.counter, ntc: 'partial' });
    const plain = evaluateOffer(s, n, { ...n.counter, ntc: 'none' });
    expect(ntc.team).toBeLessThanOrEqual(plain.team);
  });

  test('accepting the club counter usually signs a valid deal', () => {
    let signed = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const { s, n } = firstNegotiation(seed);
      const p = s.players[n.playerId];
      // Meet at the club's limit: the club is likely to say yes, the client often too.
      const out = sendOffer(s, n.id, { salary: Math.round((n.clubMax * 0.97) / 25_000) * 25_000, years: n.clientYears, bonus: 0, ntc: 'none' });
      if (out === 'signed') {
        signed++;
        expect(contractEndSeason(p.contract!)).toBeGreaterThan(s.date.season);
        expect(p.contract!.salaries.every((x) => x > 0)).toBe(true);
        expect(p.contract!.salaries.length).toBeLessThanOrEqual(CONTRACT.maxYears + 1);
      }
      expect(checkInvariants(s)).toEqual([]);
    }
    expect(signed).toBeGreaterThan(3);
  });

  test('asking for the moon ends talks', () => {
    const { s, n } = firstNegotiation(3);
    let out = '';
    for (let i = 0; i < 6 && n.status === 'open'; i++) out = sendOffer(s, n.id, { salary: n.clubMax * 2, years: 8, bonus: 1_000_000, ntc: 'full' });
    expect(out).toBe('walked');
    expect(n.status).toBe('walked');
    expect(() => sendOffer(s, n.id, n.counter)).toThrow();
  });

  test('market play over many seasons is deterministic and keeps the world valid', () => {
    const run = () => {
      const s = newGame(21);
      s.agencies[s.playerAgencyId].cash = 10_000_000;
      const rng = new Rng(4);
      let signed = 0;
      for (let w = 0; w < 52 * 6; w++) {
        agentWeek(s, rng);
        signed += s.negotiations.filter((n) => n.status === 'signed' && n.messages[n.messages.length - 1].key === 'neg.signed' && !counted.has(n.id) && counted.add(n.id)).length;
        advanceWeek(s);
      }
      return { s, signed };
    };
    const counted = new Set<string>();
    const { s: a, signed: signedTotal } = run();
    counted.clear();
    const { s: b } = run();
    expect(a.rngState).toBe(b.rngState);
    expect(a.negotiations.map((n) => `${n.id}:${n.status}`)).toEqual(b.negotiations.map((n) => `${n.id}:${n.status}`));
    expect(checkInvariants(a)).toEqual([]);
    const all = a.negotiations;
    expect(signedTotal).toBeGreaterThan(3);
    // Every client still active has a contract or is a free agent waiting on the market.
    for (const p of clientsOf(a)) if (p.level !== 'retired') expect(p.contract || p.level === 'fa' || ['junior', 'college', 'euro'].includes(p.level)).toBeTruthy();
    // Every message and inbox key has a string.
    const keys = new Set<string>();
    for (const n of all) for (const m of n.messages) keys.add(m.key);
    for (const m of a.inbox) keys.add(m.titleKey).add(m.bodyKey);
    const missing = [...keys].filter((k) => !strings[k]);
    expect(missing).toEqual([]);
  });

  test('free-agent clients get offers in free agency', () => {
    const s = newGame(8);
    const p = clientsOf(s).find((x) => x.contract && x.clubId && x.level === 'main' && x.ovr >= 65)!;
    // Expire his deal this season and go to free agency.
    p.contract!.salaries = p.contract!.salaries.slice(0, s.date.season - p.contract!.startSeason + 1);
    p.age = Math.max(p.age, 28);
    // An attentive agent keeps him on the books until free agency.
    while (s.date.week < CALENDAR.freeAgencyWeek + 3) {
      p.satisfaction = 90;
      p.morale = 80;
      advanceWeek(s);
    }
    const offers = s.negotiations.filter((n) => n.playerId === p.id);
    expect(offers.length).toBeGreaterThan(0);
    while (s.date.week !== CALENDAR.freeAgencyActiveUntil + 1) advanceWeek(s);
    // Ignored offers: by the end of free agency he signs on his own or offers expire.
    expect(checkInvariants(s)).toEqual([]);
  });
});

describe('agent actions', () => {
  test('pitch: one try per season and the client list grows on success', () => {
    const s = newGame(13);
    s.agencies[s.playerAgencyId].cash = 1_000_000;
    const prospects = Object.values(s.players).filter((p) => p.level === 'junior' && !p.agencyId).slice(0, 30);
    let signed = 0;
    for (const p of prospects) {
      if (pitchBlocker(s, p)) continue;
      const before = s.agencies[s.playerAgencyId].clients.length;
      const r = pitchPlayer(s, p.id, 'discount');
      if (r.signed) {
        signed++;
        expect(s.agencies[s.playerAgencyId].clients.length).toBe(before + 1);
        expect(p.agentFee).toBeCloseTo(0.03);
      }
      expect(pitchBlocker(s, p)).not.toBeNull();
    }
    expect(signed).toBeGreaterThan(0);
    expect(checkInvariants(s)).toEqual([]);
  });

  test('trade request: once per season, keeps the world valid', () => {
    const s = newGame(17);
    s.date.week = 10;
    let tried = 0;
    for (const p of clientsOf(s)) {
      if (tradeRequestBlocker(s, p)) continue;
      requestTrade(s, p.id);
      tried++;
      expect(tradeRequestBlocker(s, p)).not.toBeNull();
    }
    expect(tried).toBeGreaterThan(0);
    expect(checkInvariants(s)).toEqual([]);
  });
});
