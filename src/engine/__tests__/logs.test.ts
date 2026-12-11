import { advanceWeek } from '../index';
import { checkInvariants, newGame } from './helpers';

describe('career and season logs', () => {
  test('a full season fills contract, injury, table and agency logs', () => {
    const s = newGame(31);
    const start = s.date.season;
    while (s.date.season === start) advanceWeek(s);
    const players = Object.values(s.players);
    expect(players.filter((p) => p.contract).every((p) => (p.contractLog ?? []).length > 0)).toBe(true);
    expect(players.some((p) => (p.injuryLog ?? []).length > 0)).toBe(true);
    const h = s.history[s.history.length - 1];
    expect(h.table).toHaveLength(s.clubOrder.length);
    expect(h.table!.filter((r) => r.po === 5)).toHaveLength(1);
    expect(h.table!.find((r) => r.po === 5)!.clubId).toBe(h.championId);
    expect(s.agencyLog).toHaveLength(1);
    expect(s.agencyLog![0].season).toBe(start);
    expect(checkInvariants(s)).toEqual([]);
  });
});
