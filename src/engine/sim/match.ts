import { INJURIES } from '../config/players';
import { MATCH } from '../config/sim';
import { MORALE } from '../config/story';
import { defenseRating, offenseRating } from '../players/ratings';
import { Rng } from '../rng';
import type {
  Club,
  GameState,
  GoalieSeasonStats,
  Id,
  Player,
  SeasonStatLine,
  SkaterSeasonStats,
} from '../types';

export interface Lineup {
  clubId: Id;
  lines: Player[][];
  pairs: Player[][];
  goalies: Player[];
  /** All dressed skaters, used for penalties and injuries. */
  skaters: Player[];
  /** Precomputed scoring / passing weights by player id. */
  shootW: Map<Id, number>;
  passW: Map<Id, number>;
  attack: number;
  defense: number;
  goalie: number;
}

const avg = (ps: Player[], f: (p: Player) => number): number => {
  if (ps.length === 0) return 40;
  let s = 0;
  for (const p of ps) s += f(p);
  return s / ps.length;
};

export function buildLineup(state: GameState, club: Club): Lineup {
  const healthy: Player[] = [];
  for (const id of club.roster) {
    const p = state.players[id];
    if (!p.injury) healthy.push(p);
  }
  healthy.sort((a, b) => b.ovr - a.ovr);
  const fwd = healthy.filter((p) => p.pos === 'C' || p.pos === 'LW' || p.pos === 'RW');
  const def = healthy.filter((p) => p.pos === 'D');
  let goalies = healthy.filter((p) => p.pos === 'G').slice(0, 2);
  // Emergency: dress whoever is left if short-handed.
  const spare = healthy.filter((p) => !fwd.slice(0, 12).includes(p) && !def.slice(0, 6).includes(p) && p.pos !== 'G');
  while (fwd.length < 12 && spare.length) fwd.push(spare.shift() as Player);
  while (def.length < 6 && spare.length) def.push(spare.shift() as Player);
  if (goalies.length === 0 && spare.length) goalies = [spare.shift() as Player];

  const lines: Player[][] = [];
  for (let i = 0; i < 4; i++) lines.push(fwd.slice(i * 3, i * 3 + 3));
  const pairs: Player[][] = [];
  for (let i = 0; i < 3; i++) pairs.push(def.slice(i * 2, i * 2 + 2));

  let attack = 0;
  let defense = 0;
  MATCH.forwardLineWeights.forEach((w, i) => {
    attack += w * avg(lines[i], offenseRating);
    defense += 0.4 * w * avg(lines[i], defenseRating);
  });
  MATCH.defensePairWeights.forEach((w, i) => {
    attack += 0.25 * w * avg(pairs[i], offenseRating);
    defense += 0.6 * w * avg(pairs[i], defenseRating);
  });
  attack /= 1.25;
  const goalie = goalies.length ? goalies[0].ovr : 35;
  const skaters: Player[] = [];
  for (const l of lines) for (const p of l) skaters.push(p);
  for (const pr of pairs) for (const p of pr) skaters.push(p);
  const shootW = new Map<Id, number>();
  const passW = new Map<Id, number>();
  for (const p of skaters) {
    const sk = p.skills as { shooting?: number; passing?: number };
    const mood = MORALE.minFactor + ((MORALE.maxFactor - MORALE.minFactor) * (p.morale ?? MORALE.baseline)) / 100;
    shootW.set(p.id, Math.pow((sk.shooting ?? 40) / 60, 3) * (p.pos === 'D' ? 0.35 : 1) * mood);
    passW.set(p.id, Math.pow((sk.passing ?? 40) / 60, 3));
  }
  return { clubId: club.id, lines, pairs, goalies, skaters, shootW, passW, attack, defense, goalie };
}

/** Get (or create) the stat line for the current season/team. */
export function statLine(p: Player, season: number, level: SeasonStatLine['level'], team: string): SeasonStatLine {
  const last = p.stats[p.stats.length - 1];
  if (last && last.season === season && last.team === team && last.level === level) return last;
  const line: SeasonStatLine = { season, level, team, ovr: p.ovr };
  if (p.pos === 'G') line.goalie = { gp: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0 };
  else line.skater = { gp: 0, g: 0, a: 0, pm: 0, pim: 0, shots: 0 };
  p.stats.push(line);
  return line;
}

function skaterStats(p: Player, season: number, playoffs: boolean): SkaterSeasonStats {
  const line = statLine(p, season, 'main', p.clubId as string);
  if (!playoffs) return line.skater as SkaterSeasonStats;
  if (!line.playoffs) line.playoffs = { gp: 0, g: 0, a: 0, pm: 0, pim: 0, shots: 0 };
  return line.playoffs as SkaterSeasonStats;
}

function goalieStats(p: Player, season: number, playoffs: boolean): GoalieSeasonStats {
  const line = statLine(p, season, 'main', p.clubId as string);
  if (p.pos !== 'G') {
    // Emergency skater in net: track in a goalie-shaped playoffs field is overkill; ignore.
    return { gp: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0 };
  }
  if (!playoffs) return line.goalie as GoalieSeasonStats;
  if (!line.playoffs) line.playoffs = { gp: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0 };
  return line.playoffs as GoalieSeasonStats;
}

export interface MatchResult {
  homeGoals: number;
  awayGoals: number;
  decidedIn: 'REG' | 'OT' | 'SO';
  injured: Player[];
}

function expectedGoals(att: Lineup, opp: Lineup, home: boolean): number {
  const prevent = 0.55 * opp.defense + 0.45 * opp.goalie;
  const ratio = att.attack / prevent;
  return MATCH.baseGoals * Math.pow(ratio, MATCH.strengthExponent) * (home ? 1 + MATCH.homeAdvantage : 1 - MATCH.homeAdvantage / 2);
}

function pickGoalie(rng: Rng, lu: Lineup, playoffs: boolean): Player | null {
  if (lu.goalies.length === 0) return null;
  if (!playoffs && lu.goalies.length > 1 && rng.chance(MATCH.backupGoalieShare)) return lu.goalies[1];
  return lu.goalies[0];
}

function pickWeighted(rng: Rng, ps: Player[], w: Map<Id, number>, skip: Player | null, skip2: Player | null): Player | null {
  let total = 0;
  for (const p of ps) if (p !== skip && p !== skip2) total += w.get(p.id) as number;
  if (total <= 0) return null;
  let r = rng.next() * total;
  let last: Player | null = null;
  for (const p of ps) {
    if (p === skip || p === skip2) continue;
    last = p;
    r -= w.get(p.id) as number;
    if (r < 0) return p;
  }
  return last;
}

const onIceBuf: Player[] = [];

function recordGoals(rng: Rng, season: number, playoffs: boolean, scoring: Lineup, conceding: Lineup, goals: number): void {
  const lineW = MATCH.forwardLineWeights as readonly number[];
  const pairW = MATCH.defensePairWeights as readonly number[];
  for (let g = 0; g < goals; g++) {
    const line = scoring.lines[rng.weightedIndex(lineW)];
    const pair = scoring.pairs[rng.weightedIndex(pairW)];
    onIceBuf.length = 0;
    for (const p of line) onIceBuf.push(p);
    for (const p of pair) onIceBuf.push(p);
    if (onIceBuf.length === 0) continue;
    const scorer = pickWeighted(rng, onIceBuf, scoring.shootW, null, null) as Player;
    skaterStats(scorer, season, playoffs).g++;
    const nAssists = rng.weightedIndex(MATCH.assistDistribution as readonly number[]);
    let first: Player | null = null;
    if (nAssists >= 1) {
      first = pickWeighted(rng, onIceBuf, scoring.passW, scorer, null);
      if (first) skaterStats(first, season, playoffs).a++;
    }
    if (nAssists >= 2 && first) {
      const second = pickWeighted(rng, onIceBuf, scoring.passW, scorer, first);
      if (second) skaterStats(second, season, playoffs).a++;
    }
    for (const p of onIceBuf) skaterStats(p, season, playoffs).pm++;
    const oppLine = conceding.lines[rng.weightedIndex(lineW)];
    const oppPair = conceding.pairs[rng.weightedIndex(pairW)];
    for (const p of oppLine) skaterStats(p, season, playoffs).pm--;
    for (const p of oppPair) skaterStats(p, season, playoffs).pm--;
  }
}

function recordSkaterGame(rng: Rng, season: number, playoffs: boolean, lu: Lineup, shots: number, injured: Player[]): void {
  const lineW = MATCH.forwardLineWeights;
  const pairW = MATCH.defensePairWeights;
  // Stochastic rounding keeps shot totals unbiased with one RNG call per player.
  lu.lines.forEach((line, li) => {
    const per = (shots * lineW[li] * 0.78) / Math.max(1, line.length);
    for (const p of line) {
      const st = skaterStats(p, season, playoffs);
      st.gp++;
      st.shots += Math.floor(per + rng.next());
    }
  });
  lu.pairs.forEach((pair, pi) => {
    const per = (shots * pairW[pi] * 0.22) / Math.max(1, pair.length);
    for (const p of pair) {
      const st = skaterStats(p, season, playoffs);
      st.gp++;
      st.shots += Math.floor(per + rng.next());
    }
  });
  const n = lu.skaters.length;
  if (n === 0) return;
  const penalties = Math.floor(MATCH.pimPerGame / 2 + rng.next() * 2 - 1);
  for (let i = 0; i < penalties; i++) skaterStats(lu.skaters[Math.floor(rng.next() * n)], season, playoffs).pim += 2;
  // Expected injuries per team-game; at most one per team per game.
  if (rng.next() < INJURIES.chancePerGame * n) injured.push(lu.skaters[Math.floor(rng.next() * n)]);
}

/** Simulate one game between two lineups and record all player stats. */
export function playMatch(rng: Rng, season: number, home: Lineup, away: Lineup, playoffs: boolean): MatchResult {
  const injured: Player[] = [];
  let hg = rng.poisson(expectedGoals(home, away, true));
  let ag = rng.poisson(expectedGoals(away, home, false));
  recordGoals(rng, season, playoffs, home, away, hg);
  recordGoals(rng, season, playoffs, away, home, ag);

  let decidedIn: MatchResult['decidedIn'] = 'REG';
  if (hg === ag) {
    const hs = home.attack + home.defense + home.goalie;
    const as = away.attack + away.defense + away.goalie;
    const homeWins = rng.chance(Math.min(0.8, Math.max(0.2, MATCH.overtimeWinShare * (hs / as))));
    decidedIn = playoffs || rng.chance(MATCH.otDecidedShare) ? 'OT' : 'SO';
    if (decidedIn === 'OT') {
      // Overtime goal gets credited to a player.
      if (homeWins) recordGoals(rng, season, playoffs, home, away, 1);
      else recordGoals(rng, season, playoffs, away, home, 1);
    }
    if (homeWins) hg++;
    else ag++;
  }

  const homeShots = Math.max(hg + 12, Math.round(hg * MATCH.shotsPerGoal * 0.5 + 16 + rng.normal(0, MATCH.shotsSd)));
  const awayShots = Math.max(ag + 12, Math.round(ag * MATCH.shotsPerGoal * 0.5 + 16 + rng.normal(0, MATCH.shotsSd)));
  recordSkaterGame(rng, season, playoffs, home, homeShots, injured);
  recordSkaterGame(rng, season, playoffs, away, awayShots, injured);

  const hgk = pickGoalie(rng, home, playoffs);
  const agk = pickGoalie(rng, away, playoffs);
  const homeWon = hg > ag;
  const goalieLine = (gk: Player | null, sa: number, ga: number, won: boolean) => {
    if (!gk) return;
    const st = goalieStats(gk, season, playoffs);
    st.gp++;
    st.sa += sa;
    st.ga += ga;
    if (won) st.w++;
    else if (decidedIn !== 'REG') st.otl++;
    else st.l++;
    if (ga === 0) st.so++;
    if (rng.chance(INJURIES.chancePerGame * INJURIES.goalieFactor)) injured.push(gk);
  };
  // Shootout winners' extra goal does not count against the goalie.
  const soAdj = decidedIn === 'SO' ? 1 : 0;
  goalieLine(hgk, awayShots, homeWon ? ag : ag - soAdj, homeWon);
  goalieLine(agk, homeShots, homeWon ? hg - soAdj : hg, !homeWon);

  return { homeGoals: hg, awayGoals: ag, decidedIn, injured };
}
