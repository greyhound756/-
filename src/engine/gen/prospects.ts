import { GENERATION } from '../config/players';
import { COLLEGES } from '../data/clubs';
import { clamp, Rng } from '../rng';
import type { GameState, Player } from '../types';
import { createPlayer, randomNation } from './players';

export type ProspectPool = 'junior' | 'college' | 'euroYouth' | 'euroPro';

export function juniorTeamName(rng: Rng, town: string, age: number, region: 'na' | 'eu'): string {
  if (region === 'na') return town;
  return `${town} ${age <= 18 ? 'U18' : 'U20'}`;
}

export function createProspect(state: GameState, rng: Rng, pool: ProspectPool, age: number): Player {
  const p = createProspectInner(state, rng, pool, age);
  // How many rival agents are chasing this prospect (more for high-potential kids).
  p.interest = Math.round(clamp((p.potential - 62) / 5 + rng.normal(0, 1), 0, 6));
  return p;
}

function createProspectInner(state: GameState, rng: Rng, pool: ProspectPool, age: number): Player {
  switch (pool) {
    case 'junior': {
      const nation = randomNation(rng, 'na');
      const p = createPlayer(state, rng, { age, level: 'junior', nation });
      p.minorTeam = juniorTeamName(rng, rng.pick(nation.towns), age, 'na');
      return p;
    }
    case 'college': {
      const nation = randomNation(rng, 'na');
      const p = createPlayer(state, rng, { age, level: 'college', nation });
      p.minorTeam = rng.pick(COLLEGES);
      return p;
    }
    case 'euroYouth': {
      const nation = randomNation(rng, 'eu');
      const p = createPlayer(state, rng, { age, level: 'euro', nation });
      p.minorTeam = juniorTeamName(rng, p.hometown, age, 'eu');
      return p;
    }
    case 'euroPro': {
      const nation = randomNation(rng, 'eu');
      const g = GENERATION.euroProOvr;
      const ovr = Math.round(clamp(rng.normal(g.mean, g.sd), 48, 78));
      const p = createPlayer(state, rng, { age, level: 'euro', nation, ovr });
      p.minorTeam = `${rng.pick(nation.towns)} HC`;
      p.proSeasons = 0;
      return p;
    }
  }
}

/** Creates one birth cohort of new 16-year-olds (called every offseason). */
export function createYouthCohort(state: GameState, rng: Rng): Player[] {
  const out: Player[] = [];
  for (let i = 0; i < GENERATION.juniorsPerCohort; i++) out.push(createProspect(state, rng, 'junior', 16));
  for (let i = 0; i < GENERATION.euroYouthPerCohort; i++) out.push(createProspect(state, rng, 'euroYouth', 16));
  return out;
}
