import { CONTRACT } from '../config/economy';
import { capHit, contractEndSeason, isRfa, makeAiContract, marketValue, yearsRemaining } from '../contracts/contracts';
import { Rng } from '../rng';
import { newGame } from './helpers';

describe('contracts', () => {
  const s = newGame(5);
  const players = Object.values(s.players);

  it('market value rises with OVR', () => {
    const base = { age: 27, pos: 'C' as const };
    const v70 = marketValue({ ...base, ovr: 70 }, 92e6, 8e5);
    const v80 = marketValue({ ...base, ovr: 80 }, 92e6, 8e5);
    const v88 = marketValue({ ...base, ovr: 88 }, 92e6, 8e5);
    expect(v70).toBeLessThan(v80);
    expect(v80).toBeLessThan(v88);
    expect(v88).toBeLessThan(15e6);
    expect(marketValue({ ...base, ovr: 40 }, 92e6, 8e5)).toBe(8e5);
  });

  it('entry-level contracts respect the ELC max', () => {
    const prospect = players.find((p) => p.level === 'junior' && p.age === 18)!;
    const c = makeAiContract(new Rng(1), s, prospect, s.clubOrder[0], s.date.season);
    expect(c.type).toBe('ELC');
    expect(c.salaries.length).toBe(3);
    for (const sal of c.salaries) expect(sal).toBeLessThanOrEqual(CONTRACT.elc.maxSalary);
  });

  it('computes cap hit, end season and years remaining', () => {
    const c = { clubId: 'x', type: 'standard' as const, startSeason: 2026, salaries: [1e6, 2e6, 3e6], signingBonus: 0, bonuses: [], ntc: 'none' as const, twoWay: false };
    expect(capHit(c)).toBe(2e6);
    expect(contractEndSeason(c)).toBe(2028);
    expect(yearsRemaining(c, 2027)).toBe(2);
  });

  it('young players are RFAs, veterans are UFAs', () => {
    const young = { ...players[0], age: 23, proSeasons: 3 };
    const vet = { ...players[0], age: 30, proSeasons: 9 };
    expect(isRfa(young)).toBe(true);
    expect(isRfa(vet)).toBe(false);
  });
});
