import { CAP, CONTRACT, VALUE_CURVE } from '../config/economy';
import { clamp, Rng } from '../rng';
import type { Contract, GameState, Id, Player } from '../types';
import { interpolate, roundTo, stepLookup } from '../util';

export function capFor(state: GameState, season: number): number {
  const caps = state.league.capBySeason;
  if (caps[season] != null) return caps[season];
  const known = Object.keys(caps).map(Number).sort((a, b) => a - b);
  return caps[known[known.length - 1]];
}

export function minSalaryFor(state: GameState, season: number): number {
  const mins = state.league.minSalaryBySeason;
  if (mins[season] != null) return mins[season];
  const known = Object.keys(mins).map(Number).sort((a, b) => a - b);
  return mins[known[known.length - 1]];
}

/** Fair yearly salary for a player at a given cap. */
export function marketValue(player: Pick<Player, 'ovr' | 'age' | 'pos'>, cap: number, minSalary: number): number {
  let v = interpolate(VALUE_CURVE, player.ovr) * cap;
  v *= interpolate(CONTRACT.ageValue, player.age);
  if (player.pos === 'G') v *= CONTRACT.goalieValueFactor;
  return Math.max(minSalary, roundTo(v, 25_000));
}

export function contractEndSeason(c: Contract): number {
  return c.startSeason + c.salaries.length - 1;
}

export function capHit(c: Contract): number {
  let sum = c.signingBonus;
  for (const s of c.salaries) sum += s;
  return Math.round(sum / c.salaries.length);
}

export function salaryInSeason(c: Contract, season: number): number {
  const i = season - c.startSeason;
  if (i < 0 || i >= c.salaries.length) return 0;
  return c.salaries[i];
}

export function isActiveIn(c: Contract, season: number): boolean {
  return season >= c.startSeason && season <= contractEndSeason(c);
}

export function yearsRemaining(c: Contract, season: number): number {
  return Math.max(0, contractEndSeason(c) - season + 1);
}

/** Would this player be a restricted free agent if his contract ended now? */
export function isRfa(player: Player): boolean {
  return player.age < CONTRACT.ufaAge && player.proSeasons < CONTRACT.ufaProSeasons;
}

export function isElcEligible(player: Player): boolean {
  return player.proSeasons === 0 && player.age <= 24 && player.contract == null;
}

export function elcYears(age: number): number {
  return stepLookup(CONTRACT.elc.yearsByAge, age);
}

/** Total main-roster cap hit for a club in a season. */
export function clubPayroll(state: GameState, clubId: Id, season: number): number {
  const club = state.clubs[clubId];
  let total = 0;
  for (const pid of club.roster) {
    const c = state.players[pid].contract;
    if (c && c.clubId === clubId && isActiveIn(c, season)) total += capHit(c);
  }
  return total;
}

export function capSpace(state: GameState, clubId: Id, season: number): number {
  return capFor(state, season) - clubPayroll(state, clubId, season);
}

/** Contract an AI club offers (and the player accepts) without agent involvement. */
export function makeAiContract(
  rng: Rng,
  state: GameState,
  player: Player,
  clubId: Id,
  startSeason: number,
  budget?: number,
): Contract {
  const cap = capFor(state, startSeason);
  const min = minSalaryFor(state, startSeason);
  if (isElcEligible(player)) {
    const years = elcYears(player.age);
    const salary = clamp(roundTo(marketValue(player, cap, min) * 0.9, 25_000), min, CONTRACT.elc.maxSalary);
    return {
      clubId,
      type: 'ELC',
      startSeason,
      salaries: new Array(years).fill(salary),
      signingBonus: 0,
      bonuses: [],
      ntc: 'none',
      twoWay: true,
    };
  }
  let value = marketValue(player, cap, min) * (1 + rng.range(-CONTRACT.aiNoise, CONTRACT.aiNoise));
  if (budget != null) value = Math.min(value, budget);
  value = Math.max(min, roundTo(value, 25_000));
  const age = player.age;
  const [lo, hi] = age <= 22 ? [1, 3] : age <= 27 ? [2, 6] : age <= 31 ? [1, 5] : [1, 2];
  let years = rng.int(lo, hi);
  if (player.ovr >= 80 && age <= 29) years = Math.max(years, rng.int(4, CONTRACT.maxYears));
  return {
    clubId,
    type: 'standard',
    startSeason,
    salaries: new Array(years).fill(value),
    signingBonus: 0,
    bonuses: [],
    ntc: player.ovr >= 82 && age >= 26 && rng.chance(0.4) ? 'partial' : 'none',
    twoWay: player.ovr < 66,
  };
}

/** Next season's cap given the current one. */
export function nextCap(rng: Rng, cap: number): number {
  return roundTo(cap * (1 + rng.range(CAP.growthMin, CAP.growthMax)), 100_000);
}
