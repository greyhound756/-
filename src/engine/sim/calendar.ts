import { CALENDAR } from '../config/league';
import type { Phase } from '../types';

export function phaseForWeek(week: number): Phase {
  const c = CALENDAR;
  if (week >= c.preseason.from && week <= c.preseason.to) return 'preseason';
  if (week === c.tradeDeadlineWeek) return 'tradeDeadline';
  if (week >= c.regular.from && week <= c.regular.to) return 'regular';
  if (week >= c.playoffs.from && week <= c.playoffs.to) return 'playoffs';
  if (week === c.draftWeek) return 'draft';
  if (week >= c.freeAgencyWeek && week <= c.freeAgencyActiveUntil) return 'freeAgency';
  return 'offseason';
}

export const isRegularSeasonWeek = (week: number): boolean =>
  week >= CALENDAR.regular.from && week <= CALENDAR.regular.to;

export const isPlayoffWeek = (week: number): boolean =>
  week >= CALENDAR.playoffs.from && week <= CALENDAR.playoffs.to;

/** Playoff round (1-based) and half (0 = games 1-4, 1 = games 5-7) for a playoff week. */
export function playoffSlot(week: number): { round: number; half: 0 | 1 } {
  const offset = week - CALENDAR.playoffs.from;
  return {
    round: Math.floor(offset / CALENDAR.weeksPerPlayoffRound) + 1,
    half: (offset % CALENDAR.weeksPerPlayoffRound) as 0 | 1,
  };
}

/** Season label, e.g. 2026 -> "2026-27". */
export function seasonLabel(season: number): string {
  return `${season}-${String((season + 1) % 100).padStart(2, '0')}`;
}

/** Approximate calendar month (1-12) for a week, used for display. */
export function monthForWeek(week: number): number {
  return ((CALENDAR.seasonStartMonth - 1 + Math.floor((week - 1) / 4.345)) % 12) + 1;
}
