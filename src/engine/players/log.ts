// Career logs kept on players for the deep player pages (contracts, injuries).

import type { ContractLogEntry, GameState, Player } from '../types';

const MAX_LOG = 30;

export function logContract(state: GameState, p: Player, how: ContractLogEntry['how']): void {
  const c = p.contract;
  if (!c) return;
  const log = (p.contractLog ??= []);
  const total = c.salaries.reduce((s, x) => s + x, 0);
  log.push({
    season: state.date.season,
    week: state.date.week,
    clubId: c.clubId,
    startSeason: c.startSeason,
    years: c.salaries.length,
    capHit: Math.round(total / Math.max(1, c.salaries.length)),
    type: c.type,
    how,
  });
  if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
}

export function logInjury(state: GameState, p: Player, name: string, weeks: number): void {
  const log = (p.injuryLog ??= []);
  log.push({ season: state.date.season, week: state.date.week, name, weeks });
  if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
}
