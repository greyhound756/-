import { CONTRACT } from '../config/economy';
import { shieldReputation } from '../agency/staff';
import { capFor, capSpace, contractEndSeason, marketValue as marketValueOf, minSalaryFor, salaryInSeason } from '../contracts/contracts';
import { addInbox, addNews } from '../messages';
import { groupOf, moveToFarm } from '../league/roster';
import { tradePlayer } from '../league/trades';
import { logContract } from '../players/log';
import { applyOvrChange, fullName } from '../players/ratings';
import { clamp, Rng } from '../rng';
import { clubName } from '../sim/playoffs';
import type { Agency, GameState, Player, StoryEffect, StoryEvent } from '../types';
import { removeFrom, roundTo } from '../util';

export const playerAgency = (state: GameState): Agency => state.agencies[state.playerAgencyId];

/** Client leaves the player's agency for a rival. */
export function clientLeaves(state: GameState, p: Player, rivalId?: string): void {
  const agency = playerAgency(state);
  removeFrom(agency.clients, p.id);
  const rival = rivalId ? state.agencies[rivalId] : undefined;
  if (rival && !rival.isPlayer) {
    rival.clients.push(p.id);
    p.agencyId = rival.id;
  } else {
    p.agencyId = null;
  }
  p.satisfaction = 60;
}

export function callUp(state: GameState, p: Player): boolean {
  if (p.level !== 'farm' || !p.clubId) return false;
  const club = state.clubs[p.clubId];
  const worst = club.roster
    .map((id) => state.players[id])
    .filter((x) => groupOf(x.pos) === groupOf(p.pos) && x.agencyId !== state.playerAgencyId)
    .sort((a, b) => a.ovr - b.ovr)[0];
  if (!worst) return false;
  moveToFarm(state, club, worst);
  removeFrom(club.farm, p.id);
  club.roster.push(p.id);
  p.level = 'main';
  p.minorTeam = null;
  return true;
}

/** Append extension years to the current deal at `salary` per year. */
function extend(state: GameState, p: Player, years: number, salary: number): boolean {
  const c = p.contract;
  if (!c) return false;
  const end = contractEndSeason(c);
  const min = minSalaryFor(state, end + 1);
  const sal = Math.max(min, roundTo(salary, 25_000));
  const total = Math.min(CONTRACT.maxYears, years);
  // Keep only seasons still to be paid, then add the new years.
  const keepFrom = Math.max(0, state.date.season - c.startSeason);
  c.salaries = c.salaries.slice(keepFrom).concat(new Array(total).fill(sal));
  c.startSeason = c.startSeason + keepFrom;
  c.type = 'standard';
  c.twoWay = false;
  logContract(state, p, 'extension');
  return true;
}

/** Bump salary for the remaining seasons if the club has the cap room. */
function raise(state: GameState, p: Player, pct: number): boolean {
  const c = p.contract;
  if (!c || !p.clubId) return false;
  const now = salaryInSeason(c, state.date.season);
  const add = roundTo(now * pct, 25_000);
  if (add <= 0 || capSpace(state, p.clubId, state.date.season) < add) return false;
  const from = Math.max(0, state.date.season - c.startSeason);
  for (let i = from; i < c.salaries.length; i++) c.salaries[i] += add;
  return true;
}

/**
 * Apply consequences of a resolved story event.
 * Returns the effects that actually happened (e.g. a trade that found no partner is dropped).
 */
export function applyEffects(state: GameState, rng: Rng, ev: StoryEvent, effects: StoryEffect[]): StoryEffect[] {
  const agency = playerAgency(state);
  const p = ev.playerId ? state.players[ev.playerId] : undefined;
  const isClient = !!p && p.agencyId === agency.id;
  const applied: StoryEffect[] = [];
  for (const e of effects) {
    let ok = true;
    switch (e.kind) {
      case 'cash':
        agency.cash += e.value;
        agency.ledger.push({ season: state.date.season, week: state.date.week, kind: e.value >= 0 ? 'bonus' : 'expense', amount: e.value, label: 'ledger.story' });
        break;
      case 'rep':
        agency.reputation = clamp(agency.reputation + shieldReputation(agency, e.value), 0, 100);
        break;
      case 'sat':
        if (p && isClient) p.satisfaction = clamp(p.satisfaction + e.value, 0, 100);
        else ok = false;
        break;
      case 'morale':
        if (p) p.morale = clamp(p.morale + e.value, 0, 100);
        else ok = false;
        break;
      case 'gm': {
        const gm = ev.gmId ? state.gms[ev.gmId] : p?.clubId ? state.gms[state.clubs[p.clubId].gmId] : undefined;
        if (gm) gm.relations[agency.id] = clamp((gm.relations[agency.id] ?? 0) + e.value, -100, 100);
        else ok = false;
        break;
      }
      case 'ovr':
        if (p) applyOvrChange(p, e.value, rng);
        else ok = false;
        break;
      case 'potential':
        if (p) p.potential = clamp(p.potential + e.value, p.ovr, 99);
        else ok = false;
        break;
      case 'heal':
        if (p?.injury) p.injury.weeksLeft = Math.max(1, Math.round(p.injury.weeksLeft * (1 - e.value)));
        else ok = false;
        break;
      case 'injure':
        if (p) {
          const base = p.injury?.weeksLeft ?? 0;
          p.injury = { name: 'injury.setback', weeksLeft: base + e.value, severity: 'moderate' };
        } else ok = false;
        break;
      case 'interest':
        if (p) p.interest = clamp(p.interest + e.value, 0, 8);
        else ok = false;
        break;
      case 'leave':
        if (p && isClient) {
          clientLeaves(state, p, ev.rivalId);
          addInbox(state, 'client', 'inbox.clientLeft.title', 'inbox.clientLeft.body', { name: fullName(p), rival: ev.rivalId ? state.agencies[ev.rivalId].name : '' }, { playerId: p.id });
        } else ok = false;
        break;
      case 'trade': {
        const res = p
          ? tradePlayer(state, rng, p, { targets: e.value > 0 ? (c) => c.strategy === 'contender' : undefined })
          : null;
        if (res) {
          ev.params.newClub = clubName(state, res.to.id);
          addNews(state, 'news.trade', { name: fullName(p as Player), from: clubName(state, res.from.id), to: clubName(state, res.to.id), back: fullName(res.back) }, { playerId: p!.id, clubId: res.to.id });
        } else ok = false;
        break;
      }
      case 'extend':
        ok = !!p && extend(state, p, e.value, Number(ev.params.salary ?? 0) * (1 + (Number(ev.params.bump ?? 0) || 0)));
        break;
      case 'raise':
        ok = !!p && raise(state, p, e.value);
        break;
      case 'callUp':
        ok = !!p && callUp(state, p);
        break;
      case 'retire':
        if (p) state.story.flags[`retire:${p.id}`] = state.date.season;
        break;
      case 'stay':
        if (p) state.story.flags[`stay:${p.id}`] = state.date.season;
        break;
    }
    if (ok) applied.push(e);
  }
  return applied;
}

/** Rough market salary used for extension offers. */
export function extensionSalary(state: GameState, p: Player, factor: number): number {
  const season = state.date.season + 1;
  const cap = state.league.capBySeason[season] ?? capFor(state, state.date.season);
  const min = state.league.minSalaryBySeason[season] ?? minSalaryFor(state, state.date.season);
  return Math.max(min, roundTo(marketValueOf(p, cap, min) * factor, 25_000));
}
