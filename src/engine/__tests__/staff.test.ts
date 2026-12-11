import { advanceWeek } from '../index';
import { createNewGame, previewAgencies } from '../gen/world';
import { officeUpkeep } from '../agency/finance';
import { fireStaff, hireBlocker, hireStaff, officeBlocker, staffMarketWeek, staffSeasonEnd, staffSlots, upgradeOffice } from '../agency/staff';
import { OFFICE, STAFF } from '../config/staff';
import { Rng } from '../rng';
import type { GameState, StaffRole } from '../types';
import { checkInvariants, newGame } from './helpers';

const hire = (s: GameState, role: StaffRole) => {
  const c = s.staffMarket!.find((x) => x.role === role)!;
  c.minReputation = 0;
  return hireStaff(s, c.id);
};

describe('staff and office', () => {
  test('the market opens with every role and hiring costs a fee and a slot', () => {
    const s = newGame(3);
    advanceWeek(s);
    const market = s.staffMarket!;
    for (const role of STAFF.roles) expect(market.some((c) => c.role === role)).toBe(true);
    const a = s.agencies[s.playerAgencyId];
    a.cash = 1_000_000;
    expect(staffSlots(a)).toBe(1);
    const c = market.find((x) => x.role === 'scout')!;
    c.minReputation = 0;
    hireStaff(s, c.id);
    expect(a.cash).toBe(1_000_000 - c.fee);
    expect(a.staff).toHaveLength(1);
    expect(s.staffMarket!.some((x) => x.id === c.id)).toBe(false);
    const next = s.staffMarket![0];
    next.minReputation = 0;
    expect(hireBlocker(s, next)).toBe('staff.err.slots');
    next.minReputation = 99;
    a.officeLevel = 3;
    expect(hireBlocker(s, next)).toBe('staff.err.reputation');
    fireStaff(s, c.id);
    expect(a.staff).toHaveLength(0);
  });

  test('office upgrades need reputation and cash', () => {
    const s = newGame(4);
    const a = s.agencies[s.playerAgencyId];
    a.reputation = 5;
    expect(officeBlocker(s)).toBe('office.err.reputation');
    a.reputation = 50;
    a.cash = 10;
    expect(officeBlocker(s)).toBe('office.err.cash');
    a.cash = 2_000_000;
    upgradeOffice(s);
    expect(a.officeLevel).toBe(2);
    expect(a.cash).toBe(2_000_000 - OFFICE.upgradeCost[0]);
    expect(staffSlots(a)).toBe(STAFF.slotsByOffice[1]);
  });

  test('finance cuts upkeep, assistants and PR do their jobs', () => {
    const s = newGame(5);
    advanceWeek(s);
    const a = s.agencies[s.playerAgencyId];
    a.cash = 5_000_000;
    a.officeLevel = 4;
    const before = officeUpkeep(a);
    hire(s, 'finance');
    expect(officeUpkeep(a)).toBeLessThan(before);
    hire(s, 'assistant');
    const rep0 = a.reputation;
    // Make sure a PR candidate exists.
    if (!s.staffMarket!.some((x) => x.role === 'pr')) s.staffMarket = [];
    staffMarketWeek(s, new Rng(9));
    hire(s, 'pr');
    for (const id of a.clients) s.players[id].satisfaction = 60;
    for (let i = 0; i < 8; i++) advanceWeek(s);
    expect(a.reputation).toBeGreaterThanOrEqual(rep0 - 3);
    expect(checkInvariants(s)).toEqual([]);
  });

  test('staff grow over seasons and employees cannot hire', () => {
    const s = newGame(6);
    advanceWeek(s);
    const a = s.agencies[s.playerAgencyId];
    a.cash = 1_000_000;
    const m = hire(s, 'lawyer');
    m.level = 1;
    const salary = m.weeklySalary;
    const rng = new Rng(1);
    for (let i = 0; i < 20; i++) staffSeasonEnd(s, rng);
    expect(m.level).toBeGreaterThan(1);
    expect(m.weeklySalary).toBeGreaterThan(salary);

    const preview = previewAgencies(7);
    const e = createNewGame({ seed: 7, agentName: 'A B', difficulty: 'normal', start: { kind: 'join', agencyId: preview[0].id } });
    advanceWeek(e);
    expect(hireBlocker(e, e.staffMarket![0])).toBe('staff.err.employee');
    expect(officeBlocker(e)).toBe('staff.err.employee');
  });

  test('a season with staff keeps the world valid', () => {
    const s = newGame(8);
    advanceWeek(s);
    const a = s.agencies[s.playerAgencyId];
    a.cash = 3_000_000;
    a.officeLevel = 3;
    for (const role of ['scout', 'lawyer'] as StaffRole[]) hire(s, role);
    const start = s.date.season;
    while (s.date.season === start) advanceWeek(s);
    expect(a.ledger.some((x) => x.kind === 'staff')).toBe(true);
    expect(s.staffMarket!.length).toBeGreaterThan(0);
    expect(checkInvariants(s)).toEqual([]);
  });
});
