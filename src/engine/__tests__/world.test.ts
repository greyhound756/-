import { LEAGUE } from '../config/league';
import { capFor, clubPayroll } from '../contracts/contracts';
import { newGame, checkInvariants } from './helpers';

describe('world generation', () => {
  const s = newGame();

  it('creates 32 clubs in 2 conferences with unique names', () => {
    expect(s.clubOrder).toHaveLength(LEAGUE.clubs);
    expect(new Set(s.clubOrder.map((id) => s.clubs[id].abbr)).size).toBe(LEAGUE.clubs);
    expect(s.clubOrder.filter((id) => s.clubs[id].conference === 0)).toHaveLength(16);
  });

  it('gives every club a full, cap-compliant roster', () => {
    for (const id of s.clubOrder) {
      const club = s.clubs[id];
      expect(club.roster.length).toBeGreaterThanOrEqual(LEAGUE.roster.min);
      expect(club.roster.length).toBeLessThanOrEqual(LEAGUE.roster.max);
      expect(club.roster.filter((p) => s.players[p].pos === 'G').length).toBe(2);
      expect(clubPayroll(s, id, s.date.season)).toBeLessThanOrEqual(capFor(s, s.date.season));
    }
  });

  it('builds an 82-game schedule for every club', () => {
    const counts: Record<string, number> = {};
    for (const g of s.league.schedule) {
      counts[g.home] = (counts[g.home] ?? 0) + 1;
      counts[g.away] = (counts[g.away] ?? 0) + 1;
      expect(g.home).not.toBe(g.away);
    }
    for (const id of s.clubOrder) expect(counts[id]).toBe(LEAGUE.gamesPerSeason);
  });

  it('no team plays twice in the same round of a week beyond its weekly share', () => {
    const perWeek: Record<string, number> = {};
    for (const g of s.league.schedule) {
      for (const c of [g.home, g.away]) perWeek[`${g.week}:${c}`] = (perWeek[`${g.week}:${c}`] ?? 0) + 1;
    }
    expect(Math.max(...Object.values(perWeek))).toBeLessThanOrEqual(4);
  });

  it('creates the player agency with starting clients', () => {
    const me = s.agencies[s.playerAgencyId];
    expect(me.isPlayer).toBe(true);
    expect(me.name).toBe('Northline Sports');
    expect(me.clients.length).toBeGreaterThanOrEqual(1);
  });

  it('has prospects in junior, college and european pools', () => {
    const levels = new Set(Object.values(s.players).map((p) => p.level));
    for (const l of ['main', 'farm', 'junior', 'college', 'euro', 'fa']) expect(levels.has(l as never)).toBe(true);
  });

  it('satisfies structural invariants', () => {
    expect(checkInvariants(s)).toEqual([]);
  });
});
