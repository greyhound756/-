import { advanceWeek } from '../index';
import { createNewGame, previewAgencies } from '../gen/world';
import { acceptOffer, careerOf, careerSeasonEnd, generateOffers, goIndependent, independenceBlocker, kindOf, rivalAgencies } from '../agency/career';
import { CAREER, RIVAL_KINDS } from '../config/agencies';
import { Rng } from '../rng';
import type { GameState } from '../types';
import { checkInvariants, newGame } from './helpers';

const joinGame = (seed: number, pick: (kinds: string[]) => number = () => 0): GameState => {
  const preview = previewAgencies(seed);
  const target = preview[pick(preview.map((a) => a.kind!))];
  return createNewGame({ seed, agentName: 'Alex Kane', difficulty: 'normal', start: { kind: 'join', agencyId: target.id } });
};

function noDoubleRepresentation(s: GameState): string[] {
  const owner = new Map<string, string>();
  const out: string[] = [];
  for (const a of Object.values(s.agencies))
    for (const id of a.clients) {
      if (owner.has(id)) out.push(`${id} in ${owner.get(id)} and ${a.id}`);
      owner.set(id, a.id);
    }
  return out;
}

describe('agency kinds and the agent career', () => {
  test('a new world has every specialization and the owner path', () => {
    const s = newGame(5);
    const rivals = Object.values(s.agencies).filter((a) => !a.isPlayer);
    expect(rivals.map((a) => a.kind).sort()).toEqual(RIVAL_KINDS.slice().sort());
    const c = careerOf(s);
    expect(c.mode).toBe('owner');
    expect(s.agencies[s.playerAgencyId].kind).toBe('generalist');
    // Specialists attract their profile.
    const share = (kind: string, pred: (p: GameState['players'][string]) => boolean) => {
      const list = rivals.filter((a) => a.kind === kind).flatMap((a) => a.clients.map((id) => s.players[id]));
      return list.filter(pred).length / Math.max(1, list.length);
    };
    const foreign = (p: GameState['players'][string]) => p.nationality !== 'CAN' && p.nationality !== 'USA';
    expect(share('european', foreign)).toBeGreaterThan(share('powerhouse', foreign));
    expect(checkInvariants(s)).toEqual([]);
  });

  test('preview matches the generated agencies', () => {
    const preview = previewAgencies(77);
    const s = createNewGame({ seed: 77, agentName: 'A B', agencyName: 'Mine', difficulty: 'normal' });
    for (const a of preview) expect(s.agencies[a.id].name).toBe(a.name);
  });

  test('joining an agency gives a desk, a salary and a share', () => {
    const s = joinGame(11, (k) => k.indexOf('generalist'));
    const desk = s.agencies[s.playerAgencyId];
    const c = careerOf(s);
    expect(c.mode).toBe('employee');
    expect(desk.parentId).toBe(c.employerId);
    expect(desk.name).toBe(s.agencies[c.employerId!].name);
    expect(desk.clients.length).toBe(CAREER.start.normal.clients);
    expect(c.target?.commission).toBeGreaterThan(0);
    const cash0 = desk.cash;
    const employerCash0 = s.agencies[c.employerId!].cash;
    for (let i = 0; i < 6; i++) advanceWeek(s);
    expect(desk.cash).toBeGreaterThan(cash0);
    expect(desk.ledger.some((e) => e.kind === 'salary')).toBe(true);
    expect(s.agencies[c.employerId!].cash).toBeGreaterThan(employerCash0);
    expect(rivalAgencies(s).some((a) => a.id === c.employerId)).toBe(false);
    expect(checkInvariants(s)).toEqual([]);
  });

  test('going independent: clients follow or stay with the old agency', () => {
    const s = joinGame(12);
    const desk = s.agencies[s.playerAgencyId];
    const employerId = careerOf(s).employerId!;
    expect(independenceBlocker(s, 'X')).toBe('career.err.name');
    desk.cash = 10_000;
    expect(independenceBlocker(s, 'Kane Hockey')).toBe('career.err.cash');
    desk.cash = 200_000;
    const book = desk.clients.slice();
    const res = goIndependent(s, 'Kane Hockey', 'prospects');
    expect(res.followed + res.stayed).toBe(book.length);
    expect(careerOf(s).mode).toBe('owner');
    expect(desk.parentId).toBeUndefined();
    expect(kindOf(desk)).toBe('prospects');
    for (const id of book) expect([desk.id, employerId]).toContain(s.players[id].agencyId);
    expect(careerOf(s).stints).toHaveLength(2);
    expect(noDoubleRepresentation(s)).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  test('job offers move the desk; buyouts sell the agency', () => {
    const s = joinGame(13);
    const desk = s.agencies[s.playerAgencyId];
    desk.reputation = 40;
    const rng = new Rng(1);
    let made = 0;
    for (let i = 0; i < 10 && !made; i++) made = generateOffers(s, rng, 1);
    expect(made).toBe(1);
    const offer = careerOf(s).offers[0];
    acceptOffer(s, offer.id);
    expect(careerOf(s).employerId).toBe(offer.agencyId);
    expect(desk.parentId).toBe(offer.agencyId);
    expect(noDoubleRepresentation(s)).toEqual([]);

    const o = newGame(14);
    const mine = o.agencies[o.playerAgencyId];
    mine.reputation = 45;
    // Hand the owner a book big enough to be worth buying.
    const extra = Object.values(o.players).filter((p) => p.level === 'main' && p.agencyId && p.agencyId !== mine.id).slice(0, 4);
    for (const p of extra) {
      const prev = o.agencies[p.agencyId!];
      prev.clients = prev.clients.filter((id) => id !== p.id);
      p.agencyId = mine.id;
      mine.clients.push(p.id);
    }
    let buy = 0;
    for (let i = 0; i < 30 && !buy; i++) buy = generateOffers(o, rng, 1);
    expect(buy).toBe(1);
    const bo = careerOf(o).offers[0];
    expect(bo.buyout).toBeGreaterThan(0);
    const cash = mine.cash;
    const clients = mine.clients.length;
    acceptOffer(o, bo.id);
    expect(careerOf(o).mode).toBe('employee');
    expect(mine.cash).toBe(cash + bo.buyout!);
    expect(mine.clients.length).toBe(clients);
    expect(checkInvariants(o)).toEqual([]);
  });

  test('season review promotes or fires', () => {
    const s = joinGame(15);
    const c = careerOf(s);
    c.gross[s.date.season] = c.target!.commission * 3;
    c.standing = 70;
    careerSeasonEnd(s, new Rng(2));
    expect(c.role).toBe('agent');
    expect(s.inbox[0].titleKey).toBe('inbox.promoted.title');

    const f = joinGame(16);
    const fc = careerOf(f);
    fc.gross[f.date.season] = 0;
    fc.standing = 25;
    careerSeasonEnd(f, new Rng(3));
    expect(fc.mode).toBe('owner');
    expect(f.inbox[0].titleKey).toBe('inbox.fired.title');
    expect(checkInvariants(f)).toEqual([]);
  });

  test('two seasons as an employee keep the world consistent', () => {
    const s = joinGame(17, (k) => k.indexOf('powerhouse'));
    const start = s.date.season;
    while (s.date.season < start + 2) advanceWeek(s);
    const c = careerOf(s);
    expect(c.gross[start]).toBeGreaterThanOrEqual(0);
    expect(s.agencyLog).toHaveLength(2);
    expect(noDoubleRepresentation(s)).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });
});
