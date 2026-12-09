import { DEVELOPMENT } from '../config/players';
import { clamp, Rng } from '../rng';
import type { GoalieSkills, Player, Position, SkaterSkills, Skills } from '../types';

const SKATER_WEIGHTS: Record<Exclude<Position, 'G'>, SkaterSkills> = {
  C: { skating: 0.18, shooting: 0.2, passing: 0.24, defense: 0.12, physical: 0.08, iq: 0.18 },
  LW: { skating: 0.2, shooting: 0.28, passing: 0.18, defense: 0.08, physical: 0.08, iq: 0.18 },
  RW: { skating: 0.2, shooting: 0.28, passing: 0.18, defense: 0.08, physical: 0.08, iq: 0.18 },
  D: { skating: 0.18, shooting: 0.08, passing: 0.16, defense: 0.32, physical: 0.14, iq: 0.12 },
};

const GOALIE_WEIGHTS: GoalieSkills = { reflexes: 0.3, positioning: 0.3, rebound: 0.15, puckHandling: 0.05, mental: 0.2 };

export const SKATER_KEYS: (keyof SkaterSkills)[] = ['skating', 'shooting', 'passing', 'defense', 'physical', 'iq'];
export const GOALIE_KEYS: (keyof GoalieSkills)[] = ['reflexes', 'positioning', 'rebound', 'puckHandling', 'mental'];

export const isGoalie = (pos: Position): boolean => pos === 'G';

export function skillKeys(pos: Position): string[] {
  return pos === 'G' ? GOALIE_KEYS : SKATER_KEYS;
}

export function computeOvr(pos: Position, skills: Skills): number {
  const weights = (pos === 'G' ? GOALIE_WEIGHTS : SKATER_WEIGHTS[pos]) as unknown as Record<string, number>;
  const s = skills as unknown as Record<string, number>;
  let total = 0;
  for (const k in weights) total += weights[k] * s[k];
  return Math.round(total);
}

/** Build a skill set whose OVR lands on `target`. */
export function generateSkills(rng: Rng, pos: Position, target: number): Skills {
  const keys = skillKeys(pos);
  const s: Record<string, number> = {};
  for (const k of keys) s[k] = target + rng.normal(0, 6);
  const skills = s as unknown as Skills;
  shiftSkills(pos, skills, target - computeOvr(pos, skills));
  return skills;
}

/** Shift all skills by delta (with a little noise) and keep within bounds. */
export function shiftSkills(pos: Position, skills: Skills, delta: number, rng?: Rng): void {
  const s = skills as unknown as Record<string, number>;
  for (const k of skillKeys(pos)) {
    const noise = rng ? rng.normal(0, 0.6) : 0;
    s[k] = clamp(Math.round((s[k] + delta + noise) * 10) / 10, 20, 99);
  }
}

/** Change a player's OVR by roughly `delta` points, keeping skills consistent. */
export function applyOvrChange(player: Player, delta: number, rng: Rng): void {
  shiftSkills(player.pos, player.skills, delta, rng);
  player.ovr = clamp(computeOvr(player.pos, player.skills), DEVELOPMENT.minOvr, DEVELOPMENT.maxOvr);
}

export function offenseRating(p: Player): number {
  if (p.pos === 'G') return 0;
  const s = p.skills as SkaterSkills;
  return s.shooting * 0.35 + s.passing * 0.25 + s.skating * 0.2 + s.iq * 0.2;
}

export function defenseRating(p: Player): number {
  if (p.pos === 'G') return p.ovr;
  const s = p.skills as SkaterSkills;
  return s.defense * 0.45 + s.physical * 0.2 + s.skating * 0.15 + s.iq * 0.2;
}

export const fullName = (p: { firstName: string; lastName: string }): string => `${p.firstName} ${p.lastName}`;
export const initials = (p: { firstName: string; lastName: string }): string =>
  `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`.toUpperCase();
