import { POTENTIAL_SCOUTING } from './config/players';
import { clamp } from './rng';
import type { Agency, Player } from './types';
import { stepLookup } from './util';

/** Scouting skill of an agency: sum of scout levels. */
export function scoutLevel(agency: Agency): number {
  return agency.staff.filter((s) => s.role === 'scout').reduce((t, s) => t + s.level, 0);
}

export function scoutError(agency: Agency): number {
  const e = POTENTIAL_SCOUTING.baseError - scoutLevel(agency) * POTENTIAL_SCOUTING.errorPerScoutLevel;
  return Math.round(Math.max(POTENTIAL_SCOUTING.minError, e));
}

/** Stable per-player pseudo-random number in [-1, 1] so estimates don't jitter between renders. */
function stableNoise(id: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (((h >>> 0) % 2001) / 1000) - 1;
}

export interface PotentialEstimate {
  low: number;
  high: number;
  grade: string;
  uncertain: boolean;
}

/** What the agency believes a player's potential is: a range plus a letter grade. */
export function estimatePotential(player: Player, agency: Agency): PotentialEstimate {
  const err = scoutError(agency);
  const center = player.potential + stableNoise(player.id, scoutLevel(agency)) * err * 0.6;
  const low = Math.round(clamp(Math.max(player.ovr, center - err / 2), 30, 99));
  const high = Math.round(clamp(center + err / 2, low + 1, 99));
  const mid = (low + high) / 2;
  const grades = POTENTIAL_SCOUTING.grades;
  let grade = grades[grades.length - 1][1];
  for (const [min, g] of grades) {
    if (mid >= min) {
      grade = g;
      break;
    }
  }
  const uncertain = err >= POTENTIAL_SCOUTING.uncertainError && stableNoise(player.id, 7) > 0.2;
  return { low, high, grade: uncertain ? `${grade.charAt(0)}?` : grade, uncertain };
}


/** Scouted range of a player's current OVR (narrower with better scouts). */
export function estimateOvr(player: Player, agency: Agency): { low: number; high: number } {
  const err = scoutError(agency);
  const center = player.ovr + stableNoise(player.id, 31 + scoutLevel(agency)) * err * 0.35;
  const low = Math.round(clamp(center - err / 2 - 1, 30, 98));
  const high = Math.round(clamp(center + err / 2 + 1, low + 1, 99));
  return { low, high };
}
