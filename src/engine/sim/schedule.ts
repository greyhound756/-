import { CALENDAR, LEAGUE } from '../config/league';
import { Rng } from '../rng';
import type { Game, Id } from '../types';

/** Circle-method round robin: returns rounds of [home, away] pairs, every team once per round. */
function roundRobin(teams: Id[]): [Id, Id][][] {
  const n = teams.length;
  const list = teams.slice();
  const rounds: [Id, Id][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: [Id, Id][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      round.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(round);
    // rotate all but the first
    list.splice(1, 0, list.pop() as Id);
  }
  return rounds;
}

/**
 * Builds an 82-game schedule: two full round robins (home and away) plus a partial third,
 * so every team plays exactly gamesPerSeason games. Rounds are spread across regular-season weeks.
 */
export function generateSchedule(rng: Rng, clubIds: Id[]): Game[] {
  const teams = rng.shuffle(clubIds.slice());
  const base = roundRobin(teams);
  const rounds: [Id, Id][][] = [];
  for (const r of base) rounds.push(r);
  for (const r of base) rounds.push(r.map(([h, a]) => [a, h] as [Id, Id]));
  const third = roundRobin(rng.shuffle(clubIds.slice()));
  const need = LEAGUE.gamesPerSeason - rounds.length;
  for (let i = 0; i < need; i++) rounds.push(third[i % third.length]);
  rng.shuffle(rounds);

  const weeks = CALENDAR.regular.to - CALENDAR.regular.from + 1;
  const games: Game[] = [];
  rounds.forEach((round, i) => {
    const week = CALENDAR.regular.from + Math.floor((i * weeks) / rounds.length);
    for (const [home, away] of round) {
      games.push({ week, home, away, played: false, homeGoals: 0, awayGoals: 0, decidedIn: null });
    }
  });
  return games;
}
