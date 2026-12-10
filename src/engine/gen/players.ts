import { GENERATION } from '../config/players';
import { NATIONS, NationPool } from '../data/names';
import { generateSkills, computeOvr } from '../players/ratings';
import { clamp, Rng } from '../rng';
import type { GameState, Id, LeagueLevel, Personality, Player, Position } from '../types';
import { newId } from '../util';

const POSITIONS: Position[] = ['C', 'LW', 'RW', 'D', 'G'];

export function randomPosition(rng: Rng): Position {
  const w = GENERATION.positionsWeights;
  return POSITIONS[rng.weightedIndex([w.C, w.LW, w.RW, w.D, w.G])];
}

export function randomNation(rng: Rng, region?: 'na' | 'eu'): NationPool {
  const pool = region ? NATIONS.filter((n) => n.region === region) : NATIONS;
  return pool[rng.weightedIndex(pool.map((n) => n.weight))];
}

export function randomPersonality(rng: Rng): Personality {
  const t = () => Math.round(clamp(rng.normal(50, 20), 5, 95));
  return { greed: t(), loyalty: t(), ambition: t(), professionalism: t(), media: t() };
}

export interface PlayerOptions {
  age: number;
  pos?: Position;
  ovr?: number;
  potential?: number;
  level: LeagueLevel;
  clubId?: Id | null;
  minorTeam?: string | null;
  nation?: NationPool;
  region?: 'na' | 'eu';
}

/** Expected OVR for a prospect of a given age and potential. */
export function prospectOvr(rng: Rng, age: number, potential: number): number {
  const at17 = rng.normal(GENERATION.prospectOvrAt17.mean, GENERATION.prospectOvrAt17.sd);
  const progress = Math.pow(clamp((age - 16) / 10, 0, 1), 0.85);
  return Math.round(clamp(at17 + (potential - at17) * progress + rng.normal(0, 1.5), 35, potential));
}

export function randomProspectPotential(rng: Rng): number {
  const p = GENERATION.prospectPotential;
  // Right-skewed: most prospects are average, a few are elite.
  const base = rng.normal(p.mean, p.sd) + (rng.chance(0.06) ? rng.range(6, 14) : 0);
  return Math.round(clamp(base, p.min, p.max));
}

export function createPlayer(state: GameState, rng: Rng, opts: PlayerOptions): Player {
  const nation = opts.nation ?? randomNation(rng, opts.region);
  const pos = opts.pos ?? randomPosition(rng);
  let potential = opts.potential;
  let ovr = opts.ovr;
  if (ovr == null) {
    potential = potential ?? randomProspectPotential(rng);
    ovr = prospectOvr(rng, opts.age, potential);
  } else if (potential == null) {
    const growth = opts.age < 22 ? Math.abs(rng.normal(6, 4)) : opts.age < 26 ? Math.abs(rng.normal(2.5, 2)) : 0;
    potential = Math.round(clamp(ovr + growth, ovr, 97));
  }
  ovr = Math.round(clamp(ovr, 35, 97));
  const skills = generateSkills(rng, pos, ovr);
  const id = newId(state, 'p');
  const player: Player = {
    id,
    firstName: rng.pick(nation.first),
    lastName: rng.pick(nation.last),
    birthYear: state.date.season - opts.age,
    age: opts.age,
    nationality: nation.code,
    hometown: rng.pick(nation.towns),
    pos,
    shoots: rng.chance(0.62) ? 'L' : 'R',
    level: opts.level,
    clubId: opts.clubId ?? null,
    rightsClubId: opts.clubId ?? null,
    minorTeam: opts.minorTeam ?? null,
    skills,
    ovr: computeOvr(pos, skills),
    potential: Math.max(potential as number, ovr),
    personality: randomPersonality(rng),
    contract: null,
    proSeasons: 0,
    draft: null,
    agencyId: null,
    satisfaction: 60,
    injury: null,
    stats: [],
    interest: 0,
    morale: 60,
  };
  state.players[id] = player;
  return player;
}
