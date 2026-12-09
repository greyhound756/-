import { CALENDAR } from '../config/league';
import { capFor, clubPayroll } from '../contracts/contracts';
import { advanceWeek } from '../tick';
import { checkInvariants, newGame } from './helpers';

describe('long careers', () => {
  it('simulates 10 seasons quickly with valid state', () => {
    const s = newGame(2026);
    const start = Date.now();
    for (let i = 0; i < CALENDAR.weeksPerSeason * 10; i++) {
      advanceWeek(s);
      if (s.date.week === 1) expect(checkInvariants(s)).toEqual([]);
    }
    const ms = Date.now() - start;
    // Desktop Node budget; phones are ~3-5x slower and the target there is < 30 s.
    expect(ms).toBeLessThan(15000);
    expect(s.history).toHaveLength(10);
    expect(s.date.season).toBe(2036);
    // World size stays bounded.
    const players = Object.keys(s.players).length;
    expect(players).toBeLessThan(4500);
    expect(JSON.stringify(s).length).toBeLessThan(12_000_000);
    // Clubs stay close to the cap.
    for (const id of s.clubOrder) expect(clubPayroll(s, id, s.date.season)).toBeLessThan(capFor(s, s.date.season) * 1.1);
    // Ratings stay in a sane band after a decade of development.
    const main = Object.values(s.players).filter((p) => p.level === 'main');
    const avg = main.reduce((t, p) => t + p.ovr, 0) / main.length;
    expect(avg).toBeGreaterThan(64);
    expect(avg).toBeLessThan(80);
    console.log(`10 seasons: ${ms} ms, players ${players}, save ${(JSON.stringify(s).length / 1e6).toFixed(1)} MB, avg main OVR ${avg.toFixed(1)}`);
  }, 60000);
});
