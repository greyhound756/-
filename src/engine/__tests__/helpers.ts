import { createNewGame } from '../gen/world';
import type { GameState } from '../types';

export const newGame = (seed = 42): GameState =>
  createNewGame({ seed, agentName: 'Alex Kane', agencyName: 'Northline Sports', difficulty: 'normal' });

/** Structural invariants that must hold after any number of simulated weeks. */
export function checkInvariants(s: GameState): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const id of s.clubOrder) {
    const club = s.clubs[id];
    for (const pid of club.roster.concat(club.farm)) {
      const p = s.players[pid];
      if (!p) errors.push(`${club.abbr}: missing player ${pid}`);
      else {
        if (p.clubId !== id) errors.push(`${p.id} clubId ${p.clubId} but listed by ${id}`);
        if (!p.contract) errors.push(`${p.id} on ${club.abbr} without contract`);
      }
      if (seen.has(pid)) errors.push(`${pid} listed twice`);
      seen.add(pid);
    }
    const goalies = club.roster.filter((pid) => s.players[pid]?.pos === 'G').length;
    if (goalies < 1) errors.push(`${club.abbr} has no goalie`);
  }
  for (const pid of s.league.freeAgents) {
    const p = s.players[pid];
    if (!p) errors.push(`missing FA ${pid}`);
    else if (p.clubId) errors.push(`FA ${pid} has club`);
    if (seen.has(pid)) errors.push(`FA ${pid} also on a club`);
  }
  for (const a of Object.values(s.agencies)) {
    for (const pid of a.clients) {
      const p = s.players[pid];
      if (!p) errors.push(`agency ${a.id} has missing client ${pid}`);
      else if (p.agencyId !== a.id) errors.push(`client ${pid} agency mismatch`);
    }
  }
  return errors;
}
