import { LEAGUE } from '../config/league';
import { logContract } from '../players/log';
import { GENERATION } from '../config/players';
import { capSpace, makeAiContract, marketValue, minSalaryFor, capFor } from '../contracts/contracts';
import { createPlayer } from '../gen/players';
import { clamp, Rng } from '../rng';
import type { Club, GameState, Id, Player, Position } from '../types';
import { removeFrom } from '../util';

type Group = 'F' | 'D' | 'G';
export const groupOf = (pos: Position): Group => (pos === 'G' ? 'G' : pos === 'D' ? 'D' : 'F');

const NEED: Record<Group, number> = { F: 13, D: 8, G: 2 };
const MIN_HEALTHY: Record<Group, number> = { F: 12, D: 6, G: 2 };

/** Average OVR of the 12F / 6D / 1G a club would dress. */
export function clubStrength(state: GameState, club: Club): number {
  const ps = club.roster.map((id) => state.players[id]).filter((p) => !p.injury);
  const top = (g: Group, n: number) =>
    ps
      .filter((p) => groupOf(p.pos) === g)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, n);
  const f = top('F', 12);
  const d = top('D', 6);
  const g = top('G', 1);
  const avg = (xs: Player[]) => (xs.length ? xs.reduce((s, p) => s + p.ovr, 0) / xs.length : 50);
  return avg(f) * 0.5 + avg(d) * 0.3 + avg(g) * 0.2;
}

export function updateClubStrategies(state: GameState): void {
  const ranked = state.clubOrder
    .map((id) => ({ id, s: clubStrength(state, state.clubs[id]) }))
    .sort((a, b) => b.s - a.s);
  ranked.forEach(({ id }, i) => {
    state.clubs[id].strategy = i < 10 ? 'contender' : i >= ranked.length - 10 ? 'rebuild' : 'bubble';
  });
}

function healthyCount(state: GameState, club: Club, g: Group): number {
  let n = 0;
  for (const id of club.roster) {
    const p = state.players[id];
    if (!p.injury && groupOf(p.pos) === g) n++;
  }
  return n;
}

export function moveToRoster(state: GameState, club: Club, p: Player): void {
  removeFrom(club.farm, p.id);
  if (!club.roster.includes(p.id)) club.roster.push(p.id);
  p.level = 'main';
  p.minorTeam = null;
}

export function moveToFarm(state: GameState, club: Club, p: Player): void {
  removeFrom(club.roster, p.id);
  if (!club.farm.includes(p.id)) club.farm.push(p.id);
  p.level = 'farm';
  p.minorTeam = `${club.city} ${club.name} (farm)`;
}

/** Sign a free agent (AI, no agent negotiation). */
export function signPlayer(state: GameState, rng: Rng, club: Club, p: Player, toRoster: boolean, startSeason: number): void {
  const space = capSpace(state, club.id, startSeason);
  p.contract = makeAiContract(rng, state, p, club.id, startSeason, toRoster ? Math.max(space, minSalaryFor(state, startSeason)) : undefined);
  logContract(state, p, 'signed');
  p.clubId = club.id;
  p.rightsClubId = club.id;
  removeFrom(state.league.freeAgents, p.id);
  if (toRoster) moveToRoster(state, club, p);
  else moveToFarm(state, club, p);
}

function bestFreeAgent(state: GameState, g: Group, maxSalary: number): Player | null {
  const season = state.date.season;
  const cap = capFor(state, season);
  const min = minSalaryFor(state, season);
  let best: Player | null = null;
  for (const id of state.league.freeAgents) {
    const p = state.players[id];
    if (groupOf(p.pos) !== g || p.injury) continue;
    // The agent negotiates for clients; clubs do not sign them unilaterally.
    if (p.agencyId === state.playerAgencyId) continue;
    if (marketValue(p, cap, min) > maxSalary) continue;
    if (!best || p.ovr > best.ovr) best = p;
  }
  return best;
}

/** Create a replacement-level player so a club can always ice a lineup. */
function replacementPlayer(state: GameState, rng: Rng, g: Group): Player {
  const pos: Position = g === 'G' ? 'G' : g === 'D' ? 'D' : rng.pick(['C', 'LW', 'RW'] as Position[]);
  const ovr = Math.round(clamp(rng.normal(GENERATION.freeAgentOvr.mean, 2), 52, 66));
  const p = createPlayer(state, rng, { age: rng.int(24, 32), pos, ovr, level: 'fa' });
  p.proSeasons = Math.max(0, p.age - 21);
  state.league.freeAgents.push(p.id);
  return p;
}

/** Ensure a club has enough healthy players per position and a full farm. */
export function ensureRoster(state: GameState, rng: Rng, club: Club, contractSeason: number): void {
  for (const g of ['G', 'D', 'F'] as Group[]) {
    let guard = 0;
    while (healthyCount(state, club, g) < MIN_HEALTHY[g] && guard++ < 6) {
      // 1) call up from farm
      const farm = club.farm
        .map((id) => state.players[id])
        .filter((p) => groupOf(p.pos) === g && !p.injury)
        .sort((a, b) => b.ovr - a.ovr)[0];
      if (farm) {
        moveToRoster(state, club, farm);
        continue;
      }
      // 2) sign a free agent within cap space
      const space = Math.max(minSalaryFor(state, contractSeason), capSpace(state, club.id, contractSeason));
      const fa = bestFreeAgent(state, g, space) ?? replacementPlayer(state, rng, g);
      signPlayer(state, rng, club, fa, true, contractSeason);
    }
  }
  // Trim roster if over the max (send weakest non-injured extras down).
  while (club.roster.length > LEAGUE.roster.max) {
    const candidates = club.roster
      .map((id) => state.players[id])
      .filter((p) => !p.injury && healthyCount(state, club, groupOf(p.pos)) > NEED[groupOf(p.pos)] - (groupOf(p.pos) === 'F' ? 1 : 0))
      .sort((a, b) => a.ovr - b.ovr);
    const out = candidates[0];
    if (!out) break;
    moveToFarm(state, club, out);
  }
}

/** Swap clearly better farm players with weaker roster players (preseason / monthly). */
export function optimizeRoster(state: GameState, club: Club): void {
  for (const g of ['F', 'D', 'G'] as Group[]) {
    for (let i = 0; i < 3; i++) {
      const farmBest = club.farm
        .map((id) => state.players[id])
        .filter((p) => groupOf(p.pos) === g && !p.injury)
        .sort((a, b) => b.ovr - a.ovr)[0];
      const rosterWorst = club.roster
        .map((id) => state.players[id])
        .filter((p) => groupOf(p.pos) === g && !p.injury)
        .sort((a, b) => a.ovr - b.ovr)[0];
      if (!farmBest || !rosterWorst || farmBest.ovr < rosterWorst.ovr + 3) break;
      moveToFarm(state, club, rosterWorst);
      moveToRoster(state, club, farmBest);
    }
  }
}

/** Keep farm teams stocked with depth. */
export function fillFarm(state: GameState, rng: Rng, club: Club, contractSeason: number): void {
  let guard = 0;
  while (club.farm.length < LEAGUE.roster.farmTarget && guard++ < 20) {
    const gCount = club.farm.filter((id) => state.players[id].pos === 'G').length;
    const dCount = club.farm.filter((id) => state.players[id].pos === 'D').length;
    const g: Group = gCount < 2 ? 'G' : dCount < 4 ? 'D' : 'F';
    const fa = bestFreeAgent(state, g, minSalaryFor(state, contractSeason) * 1.5) ?? replacementPlayer(state, rng, g);
    signPlayer(state, rng, club, fa, false, contractSeason);
  }
  while (club.farm.length > LEAGUE.roster.farmMax) {
    const worst = club.farm.map((id) => state.players[id]).sort((a, b) => a.ovr - b.ovr)[0];
    releasePlayer(state, club, worst);
  }
}

export function releasePlayer(state: GameState, club: Club, p: Player): void {
  removeFrom(club.roster, p.id);
  removeFrom(club.farm, p.id);
  p.clubId = null;
  p.rightsClubId = null;
  p.contract = null;
  p.level = 'fa';
  p.minorTeam = null;
  if (!state.league.freeAgents.includes(p.id)) state.league.freeAgents.push(p.id);
}

export function clubOf(state: GameState, id: Id | null): Club | null {
  return id ? state.clubs[id] ?? null : null;
}
