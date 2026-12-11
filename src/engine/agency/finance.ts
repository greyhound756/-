import { AGENCY } from '../config/economy';
import { assistantBonus, staffLevelOf, upkeepFactor } from './staff';
import { STAFF } from '../config/staff';
import { CALENDAR } from '../config/league';
import { salaryInSeason } from '../contracts/contracts';
import { clamp } from '../rng';
import type { Agency, GameState, Player } from '../types';

export function clientLimit(agency: Agency): number {
  if (agency.clientCap != null) return agency.clientCap;
  return AGENCY.clientLimitByOffice[clamp(agency.officeLevel, 1, AGENCY.clientLimitByOffice.length) - 1];
}

export function officeUpkeep(agency: Agency): number {
  // A desk's office is paid by the employer.
  if (agency.parentId) return 0;
  const base = AGENCY.officeUpkeepWeekly[clamp(agency.officeLevel, 1, AGENCY.officeUpkeepWeekly.length) - 1];
  return Math.round(base * upkeepFactor(agency));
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
  const career = state.career;
  if (career) career.gross[season] = (career.gross[season] ?? 0) + commission;
  const employer = agency.parentId ? state.agencies[agency.parentId] : undefined;
  if (employer && career) {
    // The agent keeps their share of the book's commission; the house keeps the rest.
    const mine = Math.round(commission * career.share);
    employer.cash += commission - mine;
    commission = mine;
    const salary = Math.round(career.salary / CALENDAR.weeksPerSeason);
    agency.cash += salary;
    if (salary) agency.ledger.push({ season, week, kind: 'salary', amount: salary, label: 'ledger.salary' });
  }
  agency.cash += commission - upkeep - staff;
  if (commission) agency.ledger.push({ season, week, kind: 'commission', amount: commission, label: 'ledger.commission' });
  if (upkeep) agency.ledger.push({ season, week, kind: 'office', amount: -upkeep, label: 'ledger.office' });
  if (staff) agency.ledger.push({ season, week, kind: 'staff', amount: -staff, label: 'ledger.staff' });

  // A PR person keeps the agency's name in the papers.
  const pr = staffLevelOf(agency, 'pr');
  if (pr) agency.reputation = clamp(agency.reputation + pr * STAFF.effects.prReputationPerWeek, 0, 100);

  // Client satisfaction drifts toward a baseline; assistants raise it.
  const baseline = AGENCY.satisfactionBaseline + assistantBonus(agency);
  for (const id of agency.clients) {
    const p = state.players[id];
    if (!p) continue;
    const d = baseline - p.satisfaction;
    p.satisfaction = clamp(p.satisfaction + Math.sign(d) * Math.min(Math.abs(d), AGENCY.satisfactionDriftPerWeek), 0, 100);
  }
}

/** Sum of ledger amounts for a season, grouped by kind. */
export function seasonFinances(agency: Agency, season: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of agency.ledger) if (e.season === season) out[e.kind] = (out[e.kind] ?? 0) + e.amount;
  return out;
}
