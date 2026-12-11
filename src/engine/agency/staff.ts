// Agency staff: the hiring market, hiring and firing, growth, and office upgrades.
import { CALENDAR } from '../config/league';
import { OFFICE, STAFF } from '../config/staff';
import { NATIONS } from '../data/names';
import { addInbox } from '../messages';
import { clamp, Rng } from '../rng';
import type { Agency, GameState, Id, StaffCandidate, StaffMember, StaffRole } from '../types';
import { newId, roundTo } from '../util';

export class StaffError extends Error {}

const absWeek = (state: GameState) => state.date.season * CALENDAR.weeksPerSeason + state.date.week;
const mine = (state: GameState): Agency => state.agencies[state.playerAgencyId];

/** Best level among staff of a role (0 if none). */
export function staffLevelOf(agency: Agency, role: StaffRole): number {
  return agency.staff.filter((m) => m.role === role).reduce((mx, m) => Math.max(mx, m.level), 0);
}

export function staffSlots(agency: Agency): number {
  if (agency.parentId) return 0;
  return STAFF.slotsByOffice[clamp(agency.officeLevel, 1, STAFF.slotsByOffice.length) - 1];
}

export function staffSalary(role: StaffRole, level: number): number {
  return roundTo(STAFF.weeklySalary[clamp(level, 1, 5) - 1] * STAFF.roleSalary[role], 50);
}

/** Multiplier on office upkeep from the finance staff. */
export function upkeepFactor(agency: Agency): number {
  const e = STAFF.effects;
  return 1 - Math.min(e.financeUpkeepMaxCut, staffLevelOf(agency, 'finance') * e.financeUpkeepCut);
}

/** Satisfaction baseline bonus from assistants. */
export function assistantBonus(agency: Agency): number {
  const e = STAFF.effects;
  const sum = agency.staff.filter((m) => m.role === 'assistant').reduce((s, m) => s + m.level, 0);
  return Math.min(e.assistantMaxSatisfaction, sum * e.assistantSatisfaction);
}

/** Club limit bonus in client negotiations from the best lawyer. */
export function lawyerBonus(agency: Agency): number {
  return staffLevelOf(agency, 'lawyer') * STAFF.effects.lawyerClubMax;
}

/** Scale a reputation change by the PR shield (only losses are softened). */
export function shieldReputation(agency: Agency, delta: number): number {
  if (delta >= 0) return delta;
  return delta * (1 - Math.min(0.5, staffLevelOf(agency, 'pr') * STAFF.effects.prShield));
}

// ---------------------------------------------------------------------------
// Market
// ---------------------------------------------------------------------------

function makeCandidate(state: GameState, rng: Rng, role?: StaffRole): StaffCandidate {
  const m = STAFF.market;
  const rep = mine(state).reputation;
  const r = role ?? rng.pick(STAFF.roles as StaffRole[]);
  const level = Math.round(clamp(rng.normal(m.levelBase + rep / m.levelRepDiv, m.levelSd), 1, 5));
  const nation = NATIONS[rng.weightedIndex(NATIONS.map((n) => n.weight))];
  const weeklySalary = roundTo(staffSalary(r, level) * rng.range(0.9, 1.15), 50);
  return {
    id: newId(state, 's'),
    name: `${rng.pick(nation.first)} ${rng.pick(nation.last)}`,
    role: r,
    level,
    weeklySalary,
    fee: weeklySalary * STAFF.feeWeeks,
    expires: absWeek(state) + rng.int(Math.round(m.expiresWeeks / 2), m.expiresWeeks),
    minReputation: STAFF.minReputationByLevel[level - 1],
  };
}

/** Weekly market upkeep: candidates leave, new ones arrive. */
export function staffMarketWeek(state: GameState, rng: Rng): void {
  const now = absWeek(state);
  const m = STAFF.market;
  let market = (state.staffMarket ??= []);
  market = state.staffMarket = market.filter((c) => c.expires >= now);
  if (market.length === 0) {
    // Fresh market: one of each role, then random ones.
    for (const role of STAFF.roles) market.push(makeCandidate(state, rng, role));
    while (market.length < m.size) market.push(makeCandidate(state, rng));
    return;
  }
  if (state.date.week % m.refreshEvery === 0) {
    for (let i = 0; i < m.newPerRefresh && market.length < m.size; i++) market.push(makeCandidate(state, rng));
  }
}

export function hireBlocker(state: GameState, c: StaffCandidate): string | null {
  const a = mine(state);
  if (a.parentId) return 'staff.err.employee';
  if (a.staff.length >= staffSlots(a)) return 'staff.err.slots';
  if (a.reputation < c.minReputation) return 'staff.err.reputation';
  if (a.cash < c.fee) return 'staff.err.cash';
  return null;
}

export function hireStaff(state: GameState, candidateId: Id): StaffMember {
  const market = state.staffMarket ?? [];
  const c = market.find((x) => x.id === candidateId);
  if (!c) throw new StaffError('staff.err.gone');
  const err = hireBlocker(state, c);
  if (err) throw new StaffError(err);
  const a = mine(state);
  a.cash -= c.fee;
  a.ledger.push({ season: state.date.season, week: state.date.week, kind: 'staff', amount: -c.fee, label: 'ledger.staffFee' });
  const member: StaffMember = { id: c.id, name: c.name, role: c.role, level: c.level, weeklySalary: c.weeklySalary, hiredSeason: state.date.season };
  a.staff.push(member);
  state.staffMarket = market.filter((x) => x.id !== c.id);
  return member;
}

export const severanceOf = (m: StaffMember): number => m.weeklySalary * STAFF.severanceWeeks;

export function fireStaff(state: GameState, staffId: Id): void {
  const a = mine(state);
  const m = a.staff.find((x) => x.id === staffId);
  if (!m) throw new StaffError('staff.err.gone');
  const pay = severanceOf(m);
  a.cash -= pay;
  a.ledger.push({ season: state.date.season, week: state.date.week, kind: 'staff', amount: -pay, label: 'ledger.severance' });
  a.staff = a.staff.filter((x) => x.id !== staffId);
}

/** Season end: experienced staff grow and ask for a raise. */
export function staffSeasonEnd(state: GameState, rng: Rng): void {
  const a = mine(state);
  for (const m of a.staff) {
    if (m.level >= 5 || !rng.chance(STAFF.growthChance)) continue;
    m.level++;
    m.weeklySalary = roundTo(m.weeklySalary * (1 + STAFF.growthRaise), 50);
    addInbox(state, 'finance', 'inbox.staffGrew.title', 'inbox.staffGrew.body', {
      name: m.name,
      role: `staff.role.${m.role}`,
      level: m.level,
      salary: m.weeklySalary * CALENDAR.weeksPerSeason,
    });
  }
}

// ---------------------------------------------------------------------------
// Office
// ---------------------------------------------------------------------------

export function officeUpgradeCost(agency: Agency): number | null {
  if (agency.officeLevel >= OFFICE.maxLevel) return null;
  return OFFICE.upgradeCost[agency.officeLevel - 1];
}

export function officeUpgradeReputation(agency: Agency): number | null {
  if (agency.officeLevel >= OFFICE.maxLevel) return null;
  return OFFICE.upgradeReputation[agency.officeLevel - 1];
}

export function officeBlocker(state: GameState): string | null {
  const a = mine(state);
  if (a.parentId) return 'staff.err.employee';
  const cost = officeUpgradeCost(a);
  if (cost == null) return 'office.err.max';
  if (a.reputation < (officeUpgradeReputation(a) ?? 0)) return 'office.err.reputation';
  if (a.cash < cost) return 'office.err.cash';
  return null;
}

export function upgradeOffice(state: GameState): number {
  const err = officeBlocker(state);
  if (err) throw new StaffError(err);
  const a = mine(state);
  const cost = officeUpgradeCost(a)!;
  a.cash -= cost;
  a.ledger.push({ season: state.date.season, week: state.date.week, kind: 'office', amount: -cost, label: 'ledger.officeUpgrade' });
  a.officeLevel++;
  return a.officeLevel;
}
