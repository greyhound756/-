import { LEAGUE } from '../config/league';
import { addNews } from '../messages';
import { Rng } from '../rng';
import type { GameState, Id, PlayoffSeries } from '../types';
import { buildLineup, Lineup, playMatch } from './match';
import { compareRows, sortedStandings } from './standings';

const winsNeeded = Math.ceil(LEAGUE.seriesLength / 2);

/** Seed round 1: 1v8, 4v5, 2v7, 3v6 in each conference (bracket order matters). */
export function startPlayoffs(state: GameState): void {
  const series: PlayoffSeries[] = [];
  for (const conf of [0, 1] as const) {
    const top = sortedStandings(state, conf).slice(0, LEAGUE.playoffTeamsPerConference).map((r) => r.clubId);
    const pairs: [number, number][] = [
      [0, 7],
      [3, 4],
      [1, 6],
      [2, 5],
    ];
    for (const [a, b] of pairs) {
      series.push({ round: 1, conference: conf, high: top[a], low: top[b], highWins: 0, lowWins: 0, winner: null });
    }
  }
  state.league.playoffs = series;
}

function better(state: GameState, a: Id, b: Id): [Id, Id] {
  const ra = state.league.standings[a];
  const rb = state.league.standings[b];
  return compareRows(ra, rb) <= 0 ? [a, b] : [b, a];
}

export function currentRound(state: GameState): number {
  return state.league.playoffs.reduce((m, s) => Math.max(m, s.round), 0);
}

/** High seed hosts games 1, 2, 5, 7. */
const HIGH_HOME = [true, true, false, false, true, false, true];

/**
 * Play one playoff week. half 0 plays up to 4 games of each series, half 1 finishes them.
 * Returns number of games played.
 */
export function playPlayoffWeek(state: GameState, rng: Rng, half: 0 | 1): number {
  const round = currentRound(state);
  const active = state.league.playoffs.filter((s) => s.round === round && !s.winner);
  const lineups: Record<Id, Lineup> = {};
  const lu = (id: Id) => (lineups[id] ??= buildLineup(state, state.clubs[id]));
  let games = 0;
  for (const s of active) {
    const limit = half === 0 ? 4 : LEAGUE.seriesLength;
    while (!s.winner && s.highWins + s.lowWins < limit) {
      const gameNo = s.highWins + s.lowWins;
      const highHome = HIGH_HOME[gameNo];
      const home = highHome ? s.high : s.low;
      const away = highHome ? s.low : s.high;
      const r = playMatch(rng, state.date.season, lu(home), lu(away), true);
      const homeWon = r.homeGoals > r.awayGoals;
      const highWon = homeWon === highHome;
      if (highWon) s.highWins++;
      else s.lowWins++;
      if (s.highWins === winsNeeded) s.winner = s.high;
      if (s.lowWins === winsNeeded) s.winner = s.low;
      games++;
    }
  }
  if (half === 1) advanceRound(state, round);
  return games;
}

function advanceRound(state: GameState, round: number): void {
  const done = state.league.playoffs.filter((s) => s.round === round);
  if (done.some((s) => !s.winner)) return;
  if (round === 4) {
    const final = done[0];
    const runnerUp = final.winner === final.high ? final.low : final.high;
    addNews(state, 'news.champion', { club: clubName(state, final.winner as Id), opponent: clubName(state, runnerUp) }, { clubId: final.winner as Id });
    return;
  }
  const next: PlayoffSeries[] = [];
  if (round < 3) {
    for (const conf of [0, 1] as const) {
      const conferenceSeries = done.filter((s) => s.conference === conf);
      for (let i = 0; i < conferenceSeries.length; i += 2) {
        const [high, low] = better(state, conferenceSeries[i].winner as Id, conferenceSeries[i + 1].winner as Id);
        next.push({ round: round + 1, conference: conf, high, low, highWins: 0, lowWins: 0, winner: null });
      }
    }
  } else {
    const [high, low] = better(state, done[0].winner as Id, done[1].winner as Id);
    next.push({ round: 4, conference: null, high, low, highWins: 0, lowWins: 0, winner: null });
  }
  state.league.playoffs.push(...next);
}

export function championOf(state: GameState): { champion: Id | null; runnerUp: Id | null } {
  const final = state.league.playoffs.find((s) => s.round === 4);
  if (!final || !final.winner) return { champion: null, runnerUp: null };
  return { champion: final.winner, runnerUp: final.winner === final.high ? final.low : final.high };
}

/** Round in which a club was eliminated (0 = missed playoffs, 5 = champion). */
export function playoffResult(state: GameState, clubId: Id): number {
  let reached = 0;
  for (const s of state.league.playoffs) {
    if (s.high === clubId || s.low === clubId) {
      reached = Math.max(reached, s.round);
      if (s.round === 4 && s.winner === clubId) return 5;
    }
  }
  return reached;
}

export const clubName = (state: GameState, id: Id): string => {
  const c = state.clubs[id];
  return `${c.city} ${c.name}`;
};
