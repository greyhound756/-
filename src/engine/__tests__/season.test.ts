import { CALENDAR } from '../config/league';
import { advanceWeek, advanceWeeks } from '../tick';
import { sortedStandings } from '../sim/standings';
import { checkInvariants, newGame } from './helpers';
import { validateSave, migrateSave } from '../save';

describe('season simulation', () => {
  const s = newGame(7);

  it('plays the whole regular season', () => {
    advanceWeeks(s, CALENDAR.regular.to);
    expect(s.league.schedule.every((g) => g.played)).toBe(true);
    for (const r of Object.values(s.league.standings)) expect(r.gp).toBe(82);
    const rows = sortedStandings(s);
    const gf = rows.reduce((t, r) => t + r.gf, 0);
    const gp = rows.reduce((t, r) => t + r.gp, 0);
    expect(gf / gp).toBeGreaterThan(2.4);
    expect(gf / gp).toBeLessThan(3.8);
    // wins == losses + otl across the league
    const w = rows.reduce((t, r) => t + r.w, 0);
    const l = rows.reduce((t, r) => t + r.l + r.otl, 0);
    expect(w).toBe(l);
  });

  it('player goals add up to team goals', () => {
    let playerGoals = 0;
    for (const p of Object.values(s.players)) {
      for (const line of p.stats) if (line.season === s.date.season && line.level === 'main' && line.skater) playerGoals += line.skater.g;
    }
    const teamGoals = Object.values(s.league.standings).reduce((t, r) => t + r.gf, 0);
    const shootoutWins = s.league.schedule.filter((g) => g.decidedIn === 'SO').length;
    expect(playerGoals).toBe(teamGoals - shootoutWins);
  });

  it('runs playoffs to a champion', () => {
    while (s.date.week <= CALENDAR.playoffs.to) advanceWeek(s);
    const final = s.league.playoffs.find((x) => x.round === 4);
    expect(final?.winner).toBeTruthy();
    expect(s.league.playoffs.filter((x) => x.round === 1)).toHaveLength(8);
    expect(s.history).toHaveLength(1);
    expect(s.history[0].championId).toBe(final?.winner);
  });

  it('completes the offseason and rolls into a new season', () => {
    const season = s.date.season;
    while (s.date.season === season) advanceWeek(s);
    expect(s.date.week).toBe(1);
    expect(s.date.phase).toBe('preseason');
    expect(s.league.capBySeason[s.date.season]).toBeGreaterThan(s.league.capBySeason[season]);
    expect(s.league.schedule.every((g) => !g.played)).toBe(true);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('survives a JSON save round-trip', () => {
    const copy = JSON.parse(JSON.stringify(s));
    expect(validateSave(copy)).toBe(true);
    const migrated = migrateSave(copy);
    advanceWeek(migrated);
    expect(migrated.date.week).toBe(2);
  });
});

describe('determinism', () => {
  it('same seed gives the same world after 40 weeks', () => {
    const a = newGame(1234);
    const b = newGame(1234);
    advanceWeeks(a, 40);
    advanceWeeks(b, 40);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('different seeds give different worlds', () => {
    expect(JSON.stringify(newGame(1).players)).not.toBe(JSON.stringify(newGame(2).players));
  });
});
