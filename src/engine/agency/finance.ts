import { AGENCY } from '../config/economy';
import { CALENDAR } from '../config/league';
import { salaryInSeason } from '../contracts/contracts';
import { clamp } from '../rng';
import type { Agency, GameState, Player } from '../types';

export function clientLimit(agency: Agency): number {
  return AGENCY.clientLimitByOffice[clamp(agency.officeLevel, 1, AGENCY.clientLimitByOffice.length) - 1];
}

export function officeUpkeep(agency: Agency): number {
  return AGENCY.officeUpkeepWeekly[clamp(agency.officeLevel, 1, AGENCY.officeUpkeepWeekly.length) - 1];
}

export function weeklyStaffCost(agency: Agency): number {
  return agency.staff.reduce((s, m) => s + m.weeklySalary, 0);
}

/** Commission the agency earns this week from one client. */
export function weeklyCommission(state: GameState, agency: Agency, p: Player): number {
  if (!p.contract) return 0;
  const salary = salaryInSeason(p.contract, state.date.season);
  return Math.round((salary / CALENDAR.weeksPerSeason) * (p.agentFee ?? agency.commissionRate));
}

/** Apply weekly income and expenses to the player's agency. */
export function processAgencyWeek(state: GameState): void {
  const agency = state.agencies[state.playerAgencyId];
  const { season, week } = state.date;
  let commission = 0;
  for (const id of agency.clients) {
    const p = state.players[id];
    if (p) commission += weeklyCommission(state, agency, p);
  }
  const upkeep = officeUpkeep(agency);
  const staff = weeklyStaffCost(agency);
  agency.cash += commission - upkeep - staff;
  if (commission) agency.ledger.push({ season, week, kind: 'commission', amount: commission, label: 'ledger.commission' });
  agency.ledger.push({ season, week, kind: 'office', amount: -upkeep, label: 'ledger.office' });
  if (staff) agency.ledger.push({ season, week, kind: 'staff', amount: -staff, label: 'ledger.staff' });

  // Client satisfaction drifts toward a baseline.
  for (const id of agency.clients) {
    const p = state.players[id];
    if (!p) continue;
    const d = AGENCY.satisfactionBaseline - p.satisfaction;
    p.satisfaction = clamp(p.satisfaction + Math.sign(d) * Math.min(Math.abs(d), AGENCY.satisfactionDriftPerWeek), 0, 100);
  }
}

/** Sum of ledger amounts for a season, grouped by kind. */
export function seasonFinances(agency: Agency, season: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of agency.ledger) if (e.season === season) out[e.kind] = (out[e.kind] ?? 0) + e.amount;
  return out;
}
